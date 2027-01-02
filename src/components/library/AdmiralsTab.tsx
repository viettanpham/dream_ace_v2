import { ChevronLeft, ExternalLink } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DOMAIN_COLOR,
  getRosterById,
  type RosterAdmiral,
} from '../../data/characterRoster';
import {
  ADMIRAL_CLASSES,
  LEGENDARY_ADMIRALS,
  resolveAdmiralById,
  sanitizeAdmiralsConfig,
  type ResolvedAdmiral,
} from '../../engine/admirals';
import {
  imageUrl,
  type ChannelReleaseEntry,
  type RosterLibraryEntry,
} from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { BtnIcon } from '../BtnIcon';
import { buildAdmiralEffectsLines } from '../command/fleetUiHelpers';
import {
  NeutralSilhouetteIcon,
  PilotThumbImage,
  getRosterThumbFallbackUrls,
} from './PilotThumbImage';
import { RosterOverviewTab } from './RosterOverviewTab';

function toSlugSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Expected CDN filename pattern matching the manager art pipeline: `axx-name-slot.webp`.
 */
export function getAdmiralExpectedCdnFilename(
  code: string,
  name: string,
  slot = 'portrait'
): string {
  const cleanCode = toSlugSegment(code) || 'a00';
  const cleanName = toSlugSegment(name) || 'admiral';
  const cleanSlot = toSlugSegment(slot) || 'portrait';
  return `${cleanCode}-${cleanName}-${cleanSlot}.webp`;
}

export function normalizeAdmiralSelectionId(rawId: string | null | undefined): string {
  if (!rawId) return LEGENDARY_ADMIRALS[0]?.id ?? 'A01';
  const trimmed = rawId.trim();
  const rosterMatch = /^adm-(a\d{2})$/i.exec(trimmed);
  if (rosterMatch) return rosterMatch[1].toUpperCase();
  const legMatch = /^(a\d{2})$/i.exec(trimmed);
  if (legMatch) return legMatch[1].toUpperCase();
  return trimmed;
}

export type AdmiralDetailTab = 'overview' | 'gallery';

/** Pictures of one admiral, prepared by LibraryView (same state as the pilot gallery). */
export interface AdmiralGallerySlot {
  entryId: string;
  imageCount: number;
  detailTab: AdmiralDetailTab;
  onChangeDetailTab: (tab: AdmiralDetailTab) => void;
  stage: ReactNode;
  grid: ReactNode;
}

export interface AdmiralsTabProps {
  admiralRosterEntries: readonly RosterLibraryEntry[];
  release: ChannelReleaseEntry | null;
  selectedAdmiralId: string | null;
  mobileShowDetail: boolean;
  onSelectAdmiral: (id: string, openMobileDetail?: boolean) => void;
  onBackToList: () => void;
  gallery?: AdmiralGallerySlot | null;
}

export function AdmiralsTab({
  admiralRosterEntries,
  release,
  selectedAdmiralId,
  mobileShowDetail,
  onSelectAdmiral,
  onBackToList,
  gallery = null,
}: AdmiralsTabProps) {
  const { t, lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const [portraitBrokenUrl, setPortraitBrokenUrl] = useState<string | null>(null);

  const admCfg = useMemo(
    () => sanitizeAdmiralsConfig(adminConfig?.admirals),
    [adminConfig?.admirals]
  );

  const fleetsById = useMemo(
    () => new Map((pilot.fleets?.ally ?? []).map((f) => [f.id, f])),
    [pilot.fleets?.ally]
  );

  const rosterEntryByCode = useMemo(() => {
    const map = new Map<string, RosterLibraryEntry>();
    for (const entry of admiralRosterEntries) {
      map.set(entry.code.toUpperCase(), entry);
    }
    return map;
  }, [admiralRosterEntries]);

  const activeId = useMemo(
    () => normalizeAdmiralSelectionId(selectedAdmiralId),
    [selectedAdmiralId]
  );

  const activeResolved: ResolvedAdmiral | null = useMemo(() => {
    const direct = resolveAdmiralById(pilot, activeId, admCfg);
    if (direct && direct.faction === 'ally') return direct;
    const firstId = LEGENDARY_ADMIRALS[0]?.id;
    return firstId ? resolveAdmiralById(pilot, firstId, admCfg) : null;
  }, [pilot, activeId, admCfg]);

  const activeRosterEntry: RosterLibraryEntry | null = useMemo(() => {
    if (!activeResolved || activeResolved.tier !== 'legendary') return null;
    return rosterEntryByCode.get(activeResolved.id.toUpperCase()) ?? null;
  }, [activeResolved, rosterEntryByCode]);

  const activeCharacter: RosterAdmiral | null = useMemo(() => {
    if (!activeResolved) return null;
    if (activeRosterEntry?.character.group === 'admiral') {
      return activeRosterEntry.character;
    }
    if (activeResolved.tier === 'legendary') {
      const fromData = getRosterById(`adm-${activeResolved.id.toLowerCase()}`);
      if (fromData?.group === 'admiral') return fromData;
    }
    const leg = LEGENDARY_ADMIRALS.find((l) => l.id === activeResolved.id);
    return {
      id: activeResolved.id,
      group: 'admiral',
      code:
        activeResolved.tier === 'legendary'
          ? activeResolved.id
          : t('admirals.tier.recruit'),
      name: activeResolved.name,
      sex: leg?.sex ?? 'M',
      age: leg?.age ?? 0,
      classId: activeResolved.classId,
      classNameVi: activeResolved.classDef.nameVi,
      title:
        lang === 'en'
          ? `Admiral ${activeResolved.name} · Specialty: ${activeResolved.classDef.nameEn}`
          : `Đô đốc ${activeResolved.name} · Chuyên môn: ${activeResolved.classDef.nameVi}`,
      origin:
        activeResolved.tier === 'legendary'
          ? 'Hạm đội chính quy Liên minh VSS.'
          : lang === 'en'
            ? 'Allied officer recruited by the VSS Fleet Command.'
            : 'Sĩ quan được Bộ Tư lệnh Liên minh VSS tuyển dụng.',
      personality: activeResolved.classDef.nameVi,
      quote: '',
      avatarPlaceholder: true,
    };
  }, [activeResolved, activeRosterEntry, lang, t]);

  const activeThumbUrls = useMemo(() => {
    if (!activeRosterEntry) return [];
    return getRosterThumbFallbackUrls(release, activeRosterEntry);
  }, [release, activeRosterEntry]);

  useEffect(() => {
    setPortraitBrokenUrl(null);
  }, [activeResolved?.id]);

  // Below 1024px the list and the profile share one scroller: open a profile at
  // its top, and come back to the same spot in the list.
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const listScrollTopRef = useRef(0);
  const handleSelect = (id: string) => {
    if (!mobileShowDetail) listScrollTopRef.current = rootRef.current?.scrollTop ?? 0;
    onSelectAdmiral(id, true);
  };
  useLayoutEffect(() => {
    if (rootRef.current) {
      rootRef.current.scrollTop = mobileShowDetail ? 0 : listScrollTopRef.current;
    }
  }, [mobileShowDetail]);
  useLayoutEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [activeResolved?.id]);

  const alliedRecruitsByClass = useMemo(() => {
    const map = new Map<
      string,
      Array<{
        id: string;
        name: string;
        fleetId: string | null;
        fleetName: string | null;
      }>
    >();
    for (const rec of pilot.admirals?.recruits ?? []) {
      if (rec.faction !== 'ally') continue;
      const list = map.get(rec.classId) ?? [];
      const fleet = rec.fleetId ? fleetsById.get(rec.fleetId) : undefined;
      list.push({
        id: rec.id,
        name: rec.name,
        fleetId: rec.fleetId,
        fleetName: fleet?.name ?? null,
      });
      map.set(rec.classId, list);
    }
    return map;
  }, [pilot.admirals?.recruits, fleetsById]);

  const recruitScale = admCfg.recruitBuffPct / 100;
  const heroUrl =
    activeThumbUrls[activeThumbUrls.length - 1] ?? activeThumbUrls[0] ?? null;
  const showHeroPortrait = Boolean(heroUrl && portraitBrokenUrl !== heroUrl);

  // Recruits and admirals without pictures keep the plain profile panel.
  const activeGallery =
    gallery && activeRosterEntry && gallery.entryId === activeRosterEntry.id
      ? gallery
      : null;
  const showGalleryGrid = activeGallery?.detailTab === 'gallery';

  return (
    <div
      ref={rootRef}
      data-testid="library-admirals-tab"
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto overflow-x-hidden lg:overflow-hidden bg-[#060910] min-w-0 max-w-full"
    >
      {/* Main Catalog: 20 Legendary Admirals + Recruit Classes */}
      <div
        className={`flex-1 min-w-0 min-h-0 lg:overflow-y-auto px-3 sm:px-5 py-4 space-y-6 ${
          mobileShowDetail ? 'hidden lg:block' : 'block'
        }`}
      >
        <section data-testid="admiral-legendary-section" className="space-y-3 min-w-0">
          <div className="space-y-0.5 min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100">
              {t('library.admiral.legendaryHeading')}
            </h2>
            <p className="text-xs text-slate-400">
              {t('library.admiral.legendarySub')}
            </p>
          </div>

          <div
            data-testid="admiral-legendary-grid"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 min-w-0"
          >
            {LEGENDARY_ADMIRALS.map((leg) => {
              const resolved = resolveAdmiralById(pilot, leg.id, admCfg);
              const classDef = resolved?.classDef;
              const className = classDef
                ? lang === 'en'
                  ? classDef.nameEn
                  : classDef.nameVi
                : leg.classId;
              const rosterEntry = rosterEntryByCode.get(leg.id.toUpperCase());
              const thumbUrls = rosterEntry
                ? getRosterThumbFallbackUrls(release, rosterEntry)
                : [];
              const fleet = resolved?.fleetId
                ? fleetsById.get(resolved.fleetId)
                : undefined;
              const imageCount =
                release && rosterEntry
                  ? rosterEntry.images.filter((img) => imageUrl(release, img)).length
                  : 0;
              const isSelected = activeResolved?.id === leg.id;
              const accent = DOMAIN_COLOR.military;

              return (
                <button
                  key={leg.id}
                  type="button"
                  data-testid={`admiral-card-${leg.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelect(leg.id)}
                  style={
                    isSelected
                      ? {
                          borderColor: accent,
                          backgroundColor: `${accent}14`,
                        }
                      : undefined
                  }
                  className={`w-full min-h-[44px] min-w-0 p-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-slate-50'
                      : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
                  }`}
                >
                  <PilotThumbImage
                    urls={thumbUrls}
                    alt={leg.name}
                    code={leg.id}
                    accentColor={accent}
                    fallbackMode="silhouette"
                    emptyBadge={t('library.noImagesBadge')}
                    containerClassName="w-14 h-14 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
                  />

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-slate-50 leading-tight truncate min-w-0">
                        {leg.name}
                      </span>
                      <span className="font-mono-nums text-[11px] text-slate-400 shrink-0">
                        {leg.id}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300 truncate">
                      {t('library.admiral.specialtyLine', { className })}
                    </div>

                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div
                        data-testid={`admiral-card-status-${leg.id}`}
                        className={`text-xs font-medium truncate min-w-0 ${
                          fleet ? 'text-sky-300' : 'text-emerald-300'
                        }`}
                      >
                        {fleet ? fleet.name : t('library.admiral.statusFree')}
                      </div>
                      {imageCount > 0 && (
                        <span
                          data-testid={`admiral-card-count-${leg.id}`}
                          className="font-mono-nums text-[11px] text-slate-400 shrink-0"
                        >
                          {t('library.imageCount', { count: imageCount })}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section: Đô đốc tuyển */}
        <section
          data-testid="admiral-recruits-section"
          className="pt-4 border-t border-slate-800/80 space-y-3 min-w-0"
        >
          <div className="space-y-0.5 min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100">
              {t('library.admiral.recruitsHeading')}
            </h2>
            <p className="text-xs text-slate-400">
              {t('library.admiral.recruitsSub', { pct: admCfg.recruitBuffPct })}
            </p>
          </div>

          <div className="space-y-2.5 min-w-0">
            {ADMIRAL_CLASSES.map((cls) => {
              const sampleResolved: ResolvedAdmiral = {
                id: `sample_${cls.classId}`,
                name: lang === 'en' ? cls.nameEn : cls.nameVi,
                classId: cls.classId,
                classDef: cls,
                tier: 'recruit',
                faction: 'ally',
                fleetId: null,
                scale: recruitScale,
              };
              const classBuffLines = buildAdmiralEffectsLines(sampleResolved, lang);
              const recruitsHere = alliedRecruitsByClass.get(cls.classId) ?? [];

              return (
                <div
                  key={cls.classId}
                  data-testid={`admiral-recruit-class-${cls.classId}`}
                  className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-3 flex flex-col sm:flex-row sm:items-start gap-3 min-w-0"
                >
                  {/* Class avatar (face hidden placeholder until art exists) */}
                  <div
                    data-testid={`admiral-class-avatar-${cls.classId}`}
                    aria-label={t('library.admiral.classArtHidden')}
                    title={t('library.admiral.classArtHidden')}
                    className="w-14 h-14 shrink-0 rounded-md border border-slate-700/80 bg-gradient-to-b from-slate-800/75 to-slate-950/95 flex flex-col items-center justify-center text-slate-500"
                  >
                    <NeutralSilhouetteIcon className="w-7 h-7 text-slate-500/85" />
                    <span className="font-mono-nums text-[9px] text-slate-400 leading-none">
                      {admCfg.recruitBuffPct}%
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
                      <h3 className="text-sm font-bold text-slate-100 break-words">
                        {lang === 'en' ? cls.nameEn : cls.nameVi}
                      </h3>
                      <span className="font-mono-nums text-[11px] text-amber-300 font-medium">
                        {t('library.admiral.recruitBadge', {
                          pct: admCfg.recruitBuffPct,
                        })}
                      </span>
                    </div>

                    <ul className="space-y-0.5 text-xs text-slate-300 leading-relaxed">
                      {classBuffLines.map((line, idx) => (
                        <li key={`${cls.classId}-rbuff-${idx}`} className="break-words">
                          {line}
                        </li>
                      ))}
                    </ul>

                    <div className="pt-1 border-t border-slate-800/70 min-w-0">
                      {recruitsHere.length === 0 ? (
                        <span className="text-[11px] text-slate-500">
                          {t('library.admiral.recruitRowNone')}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {recruitsHere.map((rec) => (
                            <div
                              key={rec.id}
                              data-testid={`admiral-recruit-entry-${rec.id}`}
                              className="inline-flex flex-wrap items-center gap-1.5 rounded border border-slate-700/80 bg-slate-950/70 px-2.5 py-1 text-xs min-w-0 max-w-full"
                            >
                              <button
                                type="button"
                                onClick={() => handleSelect(rec.id)}
                                className="font-semibold text-slate-100 hover:text-amber-300 cursor-pointer truncate"
                              >
                                {rec.name}
                              </button>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              {rec.fleetId && rec.fleetName ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCommandSubTab('fleet', rec.fleetId!)
                                  }
                                  className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer font-medium"
                                >
                                  <span>{rec.fleetName}</span>
                                  <ExternalLink
                                    className="w-3 h-3 shrink-0"
                                    aria-hidden="true"
                                  />
                                </button>
                              ) : (
                                <span className="text-emerald-300 font-medium">
                                  {t('library.admiral.statusFree')}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Profile Panel */}
      {activeCharacter && activeResolved && (
        <aside
          ref={panelRef}
          data-testid="admiral-profile-panel"
          className={`w-full lg:w-[440px] xl:w-[480px] shrink-0 min-h-0 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#090D15]/95 lg:overflow-y-auto ${
            mobileShowDetail ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="lg:hidden px-3 py-2 border-b border-slate-800/80 bg-[#090D15] flex items-center justify-between">
            <button
              type="button"
              data-testid="admiral-mobile-back"
              onClick={onBackToList}
              className="min-h-[44px] px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('library.admiral.backToGrid')}</span>
            </button>
          </div>

          {/* Portrait / Placeholder header */}
          <div className="p-4 border-b border-slate-800/80 flex items-center gap-3.5 min-w-0">
            <div className="w-20 h-20 shrink-0 rounded-lg border border-slate-700/80 bg-slate-900 overflow-hidden flex items-center justify-center">
              {showHeroPortrait && heroUrl ? (
                <img
                  src={heroUrl}
                  alt={activeCharacter.name}
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitBrokenUrl(heroUrl)}
                  data-testid="admiral-profile-image"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div
                  data-testid="admiral-profile-placeholder"
                  className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-800/75 to-slate-950/95 text-slate-500"
                >
                  <NeutralSilhouetteIcon className="w-9 h-9 text-slate-500/85" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-medium text-amber-300/90">
                {activeResolved.tier === 'legendary'
                  ? t('library.admiral.legendaryBadge', {
                      code: activeResolved.id,
                    })
                  : t('library.admiral.recruitBadge', {
                      pct: Math.round(activeResolved.scale * 100),
                    })}
              </div>
              <h2
                data-testid="admiral-profile-name"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-50 leading-tight break-words"
              >
                {activeCharacter.name}
              </h2>
              <div className="text-xs text-slate-400">
                {activeResolved.tier === 'legendary' && !showHeroPortrait
                  ? t('library.noImagesSoon')
                  : activeCharacter.title}
              </div>
            </div>
          </div>

          {activeGallery && (
            <div
              className={`shrink-0 bg-[#090D15] border-b border-slate-800/80 ${
                showGalleryGrid ? 'sticky top-0 z-20' : ''
              }`}
            >
              {activeGallery.stage}
              <div className="px-4 py-2 flex items-center gap-1.5">
                {(['overview', 'gallery'] as const).map((tab) => {
                  const active = activeGallery.detailTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      data-testid={`admiral-tab-${tab}`}
                      aria-pressed={active}
                      onClick={() => activeGallery.onChangeDetailTab(tab)}
                      className={`flex-1 lg:flex-none min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                          : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
                      }`}
                    >
                      <BtnIcon n="see" gap />
                      {tab === 'overview'
                        ? t('library.roster.tabProfile')
                        : t('library.tab.gallery', { count: activeGallery.imageCount })}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-4 min-w-0">
            {showGalleryGrid ? (
              activeGallery?.grid
            ) : (
              <RosterOverviewTab
                character={activeCharacter}
                admiralOverride={activeResolved}
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
