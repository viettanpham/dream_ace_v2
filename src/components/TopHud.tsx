import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Coins,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  PanelTopClose,
  PanelTopOpen,
  Radar,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_EVENT_TIMEZONE } from '../data/events';
import { getCatalogRow } from '../data/iconCatalog';
import {
  getActiveEventEffects,
  type ActiveEventItemView,
} from '../engine/event3';
import { getActiveEvents, getEventStartGate } from '../engine/events';
import { isAnyCheatActive } from '../engine/inventory';
import { sanitizeWorldTimeConfig } from '../engine/migration';
import { getNationBuffView } from '../engine/nationBuffs';
import {
  getStarterSupportMaxLevel,
  SYS_STARTER_SUPPORT_EVENT_ID,
} from '../engine/starterSupport';
import { getEffectiveStarterSupportWorldLevel } from '../engine/worldLevel';
import { getExpForNextLevel } from '../engine/stats';
import { getClassName, useI18n } from '../i18n';
import { ENABLE_ADMIN_CP, useGameStore } from '../store/useGameStore';
import type {
  EventLayer,
  IconCatalogModRow,
  NationBuffEffectPolarity,
  NationBuffsView,
} from '../types/game';
import {
  formatClockCompact,
  formatClockDateTime,
  formatNextMonth,
  formatWorldDuration,
  getWorldClockView,
  pad2,
} from '../utils/worldClockView';
import {
  formatShortUnitName,
  useBattleLayoutMode,
} from '../utils/battleDisplay';
import {
  formatDurationHuman,
  formatEventModifiersWords,
  formatEventRemainingText,
  getEventCatalogIcon,
  getEventLocalizedName,
  getMsUntilUpcomingStart,
} from '../utils/eventUi';
import {
  TOP_HUD_LEAVE_BATTLE_EVENT,
  useNavLayoutPrefs,
} from '../utils/hubNav';
import { useShowAdditionalInfo } from '../utils/showAdditionalInfo';
import { BottomSheet } from './BottomSheet';
import { CloudSaveSection } from './CloudSaveSection';
import { EffectsSettingsPanel } from './EffectsSettingsPanel';
import { LanguageToggle } from './LanguageToggle';
import { SaveTransferSection } from './SaveTransferSection';
import { StatBar } from './StatBar';

type LeaveDestination = 'TITLE' | 'HANGAR';

const NATION_BUFF_EFFECT_ICON_ID: Readonly<Record<string, string>> = {
  incomePct: 'RW01',
  baseSharePlusPct: 'RW01',
  frontFundPct: 'RW01',
  commitBudgetDelta: 'RW01',
  recruitCostPct: 'RW07',
  buildCostPct: 'RW07',
  supplyCostPct: 'RW07',
  marketTaxPct: 'RW07',
  mineCostPct: 'RW07',
  repairFeePct: 'RW08',
  repairDaysMinus: 'RW08',
  repairTimePct: 'RW08',
  buildTimePct: 'RW08',
  garrisonRepairPct: 'RW08',
  defPct: 'EV02',
  defPctOwnBases: 'EV02',
  garrisonCapPlus: 'EV02',
  garrisonCapPct: 'EV02',
  garrisonUpkeepPct: 'EV02',
  shieldPctBoth: 'BS05',
  siegeShieldRegenPct: 'BS05',
  siegeHpMaxPct: 'SS01',
  revengeCmdHp: 'SS01',
  revengeSideHp: 'SS01',
  atkPctAssault: 'BS01',
  siegeDealtPct: 'BS01',
  commitShiftAll_assault: 'BS01',
  revengeCmdAtk: 'BS01',
  revengeSideAtk: 'BS01',
  siegeTakenPct: 'EV01',
  siegeDamageTakenPct: 'EV01',
  commitShiftAll_defend: 'BS02',
  commitShiftAll_patrol: 'EV12',
  securityPresencePct: 'EV12',
  presencePct: 'EV12',
  securityOffset: 'EV12',
  securityCalmPct: 'EV12',
  securityDeltaPerUpdate: 'EV12',
  commitShiftAll_pirate: 'EV11',
  pirateMult: 'EV11',
  pirateUnansweredPct: 'EV11',
  pirateUnansweredPenaltyPct: 'EV11',
  raidChancePct: 'DB09',
  raidWarnDays: 'DB09',
  raidWarnDaysPlus: 'DB09',
  tensionRatePct: 'SS10',
  pairTensionPct: 'SS10',
  supplyDecayPct: 'RW09',
  supplyCapPlus: 'RW09',
  storageCapPct: 'RW09',
  popGrowthPct: 'CC12',
  attractionPct: 'CC12',
  deathPct: 'CC12',
  refugeeIntakePct: 'CC12',
  chiVienPct: 'EV13',
  intelRangePlus: 'EV14',
  revealHidden: 'EV14',
  hauThuanGainPct: 'RW04',
  revengeCmdExp: 'RW02',
  revengeSideExp: 'RW02',
};

function getNationBuffEffectIconId(key: string): string | undefined {
  if (key.startsWith('rankMult_')) return 'RW04';
  return NATION_BUFF_EFFECT_ICON_ID[key];
}

function NationBuffEffectIcon({
  effectKey,
  mods,
}: {
  effectKey: string;
  mods?: readonly IconCatalogModRow[] | null;
}) {
  const iconId = getNationBuffEffectIconId(effectKey);
  if (!iconId) return null;
  const row = getCatalogRow(iconId, mods) ?? null;
  if (!row || !row.symbol) return null;
  return (
    <span
      className="material-symbols-outlined w-3.5 h-3.5 inline-flex items-center justify-center leading-none select-none shrink-0"
      style={{ fontSize: '14px', color: row.color }}
      aria-hidden="true"
    >
      {row.symbol}
    </span>
  );
}

const POLARITY_VALUE_CLASS: Record<NationBuffEffectPolarity, string> = {
  good: 'text-emerald-300',
  bad: 'text-rose-300',
  neutral: 'text-slate-300',
};

function NationBuffsContent({
  nationBuffView,
  iconMods,
}: {
  nationBuffView: NationBuffsView;
  iconMods?: readonly IconCatalogModRow[] | null;
}) {
  const { t } = useI18n();
  const [openSections, setOpenSections] = useState<{
    ally: boolean;
    enemy: boolean;
  }>({
    ally: true,
    enemy: false,
  });

  const sections = [
    {
      key: 'ally' as const,
      nation: nationBuffView.allyNationName,
      factionTag: t('nationBuffs.factionAlly'),
      rows: nationBuffView.allyRows,
    },
    {
      key: 'enemy' as const,
      nation: nationBuffView.enemyNationName,
      factionTag: t('nationBuffs.factionEnemy'),
      rows: nationBuffView.enemyRows,
    },
  ];

  return (
    <div className="space-y-2 min-w-0">
      {sections.map((col) => {
        const isOpen = openSections[col.key];
        return (
          <section
            key={col.key}
            data-testid={`nation-buffs-col-${col.key}`}
            className="space-y-1.5 min-w-0"
          >
            <button
              type="button"
              data-testid={`nation-buffs-section-toggle-${col.key}`}
              aria-expanded={isOpen}
              onClick={() =>
                setOpenSections((prev) => ({
                  ...prev,
                  [col.key]: !prev[col.key],
                }))
              }
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-900 text-left cursor-pointer transition-colors min-w-0"
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-100 truncate">
                  {col.nation}
                </span>
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                    col.key === 'ally'
                      ? 'bg-sky-500/15 text-sky-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {col.factionTag}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-nums tabular-nums text-[11px] font-semibold text-slate-400">
                  {col.rows.length}
                </span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>
            </button>

            {isOpen && (
              <div
                data-testid={`nation-buffs-section-body-${col.key}`}
                className="space-y-1.5 min-w-0"
              >
                {col.rows.length === 0 ? (
                  <div className="px-2.5 py-1.5 text-[11px] text-slate-500">
                    {t('nationBuffs.noneActive')}
                  </div>
                ) : (
                  col.rows.map((row) => (
                    <div
                      key={`${col.key}-${row.id}`}
                      data-testid={`nation-buff-card-${row.id}`}
                      className="p-2 rounded-lg border border-slate-800/90 bg-slate-900/60 space-y-1 min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[11px] font-semibold text-slate-100 min-w-0 break-words">
                          {row.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                              row.kind === 'policy'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-sky-500/15 text-sky-300'
                            }`}
                          >
                            {row.kind === 'policy'
                              ? t('nationBuffs.kindPolicy')
                              : t('nationBuffs.kindBuff')}
                          </span>
                          {row.kind === 'buff' && row.rank > 0 && (
                            <span className="font-mono-nums tabular-nums text-[10px] font-bold text-sky-300">
                              R{row.rank}
                            </span>
                          )}
                        </div>
                      </div>

                      {row.effects && row.effects.length > 0 ? (
                        <div className="space-y-0.5 min-w-0">
                          {row.effects.map((ef, idx) => {
                            const arrow =
                              ef.direction === 'up'
                                ? ' ▲'
                                : ef.direction === 'down'
                                  ? ' ▼'
                                  : '';
                            return (
                              <div
                                key={`${row.id}-${ef.key}-${idx}`}
                                className="flex items-center justify-between gap-2 text-[11px] leading-snug min-w-0"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <NationBuffEffectIcon
                                    effectKey={ef.key}
                                    mods={iconMods}
                                  />
                                  <span className="text-slate-300 min-w-0 break-words">
                                    {ef.label}
                                  </span>
                                </div>
                                <span
                                  className={`font-mono-nums tabular-nums font-semibold whitespace-nowrap shrink-0 ${POLARITY_VALUE_CLASS[ef.polarity]}`}
                                >
                                  {ef.valueText}
                                  {arrow}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        row.effectText && (
                          <div className="text-[11px] text-slate-300 leading-snug break-words">
                            {row.effectText}
                          </div>
                        )
                      )}

                      {row.extraNote && (
                        <div className="text-[10px] text-amber-300/90 leading-snug break-words pt-0.5">
                          {row.extraNote}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function handleBrandLogoTap(opts: {
  isBattleActive: boolean;
  onConfirmLeaveBattle: () => void;
  setScreen: (screen: 'TITLE') => void;
}): void {
  if (opts.isBattleActive) {
    opts.onConfirmLeaveBattle();
    return;
  }
  opts.setScreen('TITLE');
}

function formatCompactHudNumber(value: number, locale: string): string {
  const abs = Math.abs(value);
  if (abs < 10_000) return value.toLocaleString(locale);
  const sep = locale.startsWith('vi') ? ',' : '.';
  if (abs >= 1_000_000) {
    const num = value / 1_000_000;
    const str =
      abs >= 10_000_000
        ? Math.round(num).toString()
        : num.toFixed(1).replace(/\.0$/, '');
    return `${str.replace('.', sep)}M`;
  }
  const num = value / 1_000;
  const str =
    abs >= 100_000
      ? Math.round(num).toString()
      : num.toFixed(1).replace(/\.0$/, '');
  return `${str.replace('.', sep)}k`;
}

export function TopHud() {
  const { lang, t } = useI18n();
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const pilot = useGameStore((s) => s.pilot);
  const muted = useGameStore((s) => s.muted);
  const battleViewMode = useGameStore((s) => s.battleViewMode);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const showAdditionalInfo = useShowAdditionalInfo();
  const setScreen = useGameStore((s) => s.setScreen);
  const activeTab = useGameStore((s) => s.activeTab);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const returnToHangar = useGameStore((s) => s.returnToHangar);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setBattleViewMode = useGameStore((s) => s.setBattleViewMode);
  const toggleAdminPanel = useGameStore((s) => s.toggleAdminPanel);

  const layoutMode = useBattleLayoutMode();
  const isPhoneBattle = screen === 'BATTLE' && layoutMode === 'phone-portrait';
  const isBattleActive = screen === 'BATTLE' && Boolean(battle && !battle.summary);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [eventPanelOpen, setEventPanelOpen] = useState(false);
  const [activeSectionExpanded, setActiveSectionExpanded] = useState(true);
  const [upcomingSectionExpanded, setUpcomingSectionExpanded] = useState(false);
  const [nationBuffPanelOpen, setNationBuffPanelOpen] = useState(false);
  const [expPopoverOpen, setExpPopoverOpen] = useState(false);
  const [creditsClickOpen, setCreditsClickOpen] = useState(false);
  const [creditsHoverOpen, setCreditsHoverOpen] = useState(false);
  const [wpClickOpen, setWpClickOpen] = useState(false);
  const [eventNowMs, setEventNowMs] = useState(() => Date.now());
  const [clockNowMs, setClockNowMs] = useState(() => Date.now());
  const eventPopoverRef = useRef<HTMLDivElement | null>(null);
  const nationBuffPopoverRef = useRef<HTMLDivElement | null>(null);
  const expPopoverRef = useRef<HTMLDivElement | null>(null);
  const creditsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const creditsPopoverRef = useRef<HTMLDivElement | null>(null);
  const wpTriggerRef = useRef<HTMLButtonElement | null>(null);
  const wpPopoverRef = useRef<HTMLDivElement | null>(null);
  const prevBattleActiveRef = useRef(isBattleActive);
  const [leaveConfirmDest, setLeaveConfirmDest] =
    useState<LeaveDestination | null>(null);

  useEffect(() => {
    if (eventPanelOpen) {
      setActiveSectionExpanded(true);
      setUpcomingSectionExpanded(false);
    }
  }, [eventPanelOpen]);

  // Refresh world clock display every 500ms while TopHud is mounted
  useEffect(() => {
    setClockNowMs(Date.now());
    const timer = window.setInterval(() => {
      setClockNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [screen]);

  // Refresh event countdowns at most once per 30s (cleaned up on unmount) and on battle end
  useEffect(() => {
    const timer = window.setInterval(() => {
      setEventNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (prevBattleActiveRef.current && !isBattleActive) {
      setEventNowMs(Date.now());
    }
    prevBattleActiveRef.current = isBattleActive;
  }, [isBattleActive]);

  const worldTime = sanitizeWorldTimeConfig(adminConfig.worldTime);
  const clockView = getWorldClockView(pilot, worldTime, clockNowMs, lang);
  const compactClock = formatClockCompact(clockView, lang);
  const fullClockText = formatClockDateTime(clockView, lang);
  const narrowDesktopClockText = `${pad2(clockView.hour)}:${pad2(clockView.minute)} · ${pad2(clockView.dayOfMonth)}/${pad2(clockView.monthOfYear)}/${clockView.year}`;
  const phoneClockText = clockView.paused
    ? `${compactClock} · ${t('worldClock.pausedShort')}`
    : clockView.worldDaysToNextMonth !== null
      ? `${compactClock} · ${t('worldClock.remainingShort', {
          dur: formatWorldDuration(clockView.worldDaysToNextMonth, lang, true),
        })}`
      : compactClock;
  const eventTimezone = adminConfig.eventTimezone ?? DEFAULT_EVENT_TIMEZONE;
  const worldDay = pilot.worldClock?.worldDay ?? 0;
  const activeEvents = useMemo(
    () =>
      getActiveEvents(
        { pilot, adminConfig, nowMs: eventNowMs, worldDay },
        eventNowMs
      ),
    [pilot, adminConfig, eventNowMs, worldDay]
  );

  const event3View = useMemo(
    () =>
      getActiveEventEffects(pilot, adminConfig, {
        worldDay: Math.max(0, Math.floor(worldDay)),
        faction: 'allied',
        lang,
        includeEnemy: false,
      }),
    [pilot, adminConfig, worldDay, lang]
  );

  const legacyExtraActiveEvents = useMemo(() => {
    const coveredRowIds = new Set(event3View.events.map((e) => e.rowId));
    return activeEvents.filter((ev) => !coveredRowIds.has(ev.id));
  }, [activeEvents, event3View.events]);

  const totalActiveEventCount =
    event3View.events.length + legacyExtraActiveEvents.length;

  const event3ByLayer = useMemo(() => {
    const groups: Record<EventLayer, ActiveEventItemView[]> = {
      world: [],
      nation: [],
      base: [],
    };
    for (const item of event3View.events) {
      groups[item.layer].push(item);
    }
    return groups;
  }, [event3View.events]);

  const upcomingEvents = useMemo(() => {
    const activeIds = new Set([
      ...activeEvents.map((e) => e.id),
      ...event3View.events.map((e) => e.rowId),
    ]);
    const list: Array<{
      event: (typeof activeEvents)[number];
      msUntil: number;
    }> = [];
    for (const ev of adminConfig.events ?? []) {
      if (activeIds.has(ev.id)) continue;
      const msUntil = getMsUntilUpcomingStart(
        ev,
        { pilot, adminConfig, nowMs: eventNowMs, worldDay },
        eventNowMs
      );
      if (msUntil !== null) {
        list.push({ event: ev, msUntil });
      }
    }
    return list.sort((a, b) => a.msUntil - b.msUntil);
  }, [activeEvents, event3View.events, adminConfig, pilot, eventNowMs, worldDay]);

  const nationBuffView = useMemo(
    () => getNationBuffView(pilot, adminConfig, lang),
    [pilot, adminConfig, lang]
  );

  useEffect(() => {
    if (totalActiveEventCount === 0 && eventPanelOpen) {
      setEventPanelOpen(false);
    }
  }, [totalActiveEventCount, eventPanelOpen]);

  useEffect(() => {
    if (nationBuffView.totalCount === 0 && nationBuffPanelOpen) {
      setNationBuffPanelOpen(false);
    }
  }, [nationBuffView.totalCount, nationBuffPanelOpen]);

  // Dismiss desktop event popover on outside click or Escape
  useEffect(() => {
    if (!eventPanelOpen || layoutMode === 'phone-portrait') return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        eventPopoverRef.current &&
        !eventPopoverRef.current.contains(e.target as Node)
      ) {
        setEventPanelOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEventPanelOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [eventPanelOpen, layoutMode]);

  // Dismiss desktop nation-buff popover on outside click or Escape
  useEffect(() => {
    if (!nationBuffPanelOpen || layoutMode === 'phone-portrait') return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        nationBuffPopoverRef.current &&
        !nationBuffPopoverRef.current.contains(e.target as Node)
      ) {
        setNationBuffPanelOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNationBuffPanelOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [nationBuffPanelOpen, layoutMode]);

  // Dismiss mobile EXP popover on outside click or Escape
  useEffect(() => {
    if (!expPopoverOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        expPopoverRef.current &&
        !expPopoverRef.current.contains(e.target as Node)
      ) {
        setExpPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpPopoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expPopoverOpen]);

  const isCreditsInfoOpen = creditsClickOpen || creditsHoverOpen;

  // Dismiss commander wallet popover on outside click or Escape
  useEffect(() => {
    if (!isCreditsInfoOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        creditsTriggerRef.current?.contains(target) ||
        creditsPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setCreditsClickOpen(false);
      setCreditsHoverOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreditsClickOpen(false);
        setCreditsHoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isCreditsInfoOpen]);

  // Dismiss WP popover on outside click or Escape
  useEffect(() => {
    if (!wpClickOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        wpTriggerRef.current?.contains(target) ||
        wpPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setWpClickOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWpClickOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [wpClickOpen]);

  // Dismiss leave-battle dialog on Escape
  useEffect(() => {
    if (!leaveConfirmDest) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLeaveConfirmDest(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [leaveConfirmDest]);

  const requestExitBattle = (dest: LeaveDestination) => {
    if (isBattleActive) {
      setLeaveConfirmDest(dest);
      return;
    }
    if (dest === 'HANGAR') {
      returnToHangar();
    } else {
      setScreen('TITLE');
    }
  };

  const { bucket, bucketPrefs, cycleTopBarMode, setTopBarMode } =
    useNavLayoutPrefs();
  const requestExitBattleRef = useRef(requestExitBattle);
  requestExitBattleRef.current = requestExitBattle;

  useEffect(() => {
    const onRequestLeave = () => {
      requestExitBattleRef.current('HANGAR');
    };
    window.addEventListener(TOP_HUD_LEAVE_BATTLE_EVENT, onRequestLeave);
    return () => {
      window.removeEventListener(TOP_HUD_LEAVE_BATTLE_EVENT, onRequestLeave);
    };
  }, []);

  const topBarMode = bucketPrefs.topBarMode;
  const topBarModeLabel = t(
    topBarMode === 'full'
      ? 'nav.topBarMode.full'
      : topBarMode === 'mini'
        ? 'nav.topBarMode.mini'
        : 'nav.topBarMode.hidden'
  );
  const isDesktopLikeBar = !isPhoneBattle && layoutMode !== 'phone-portrait';

  const confirmExitBattle = () => {
    const dest = leaveConfirmDest;
    setLeaveConfirmDest(null);
    if (!dest) return;
    returnToHangar();
    if (dest === 'TITLE') {
      setScreen('TITLE');
    }
  };

  const handleBrandTap = () =>
    handleBrandLogoTap({
      isBattleActive,
      onConfirmLeaveBattle: () => setLeaveConfirmDest('HANGAR'),
      setScreen,
    });

  const activeGear = pilot.gears[pilot.activeGearId];
  const expNeeded = getExpForNextLevel(activeGear.level);
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilotDisplayName = (pilot.name || 'Vance').trim() || 'Vance';
  const pilotInitial = pilotDisplayName.charAt(0).toUpperCase();
  const expText = `${activeGear.exp.toLocaleString(locale)} / ${expNeeded.toLocaleString(locale)} EXP`;
  const nextMonthText = formatNextMonth(clockView, lang);
  const cheatsActive = isAnyCheatActive(adminConfig);
  const showAdminBtn = ENABLE_ADMIN_CP;
  const effectiveDefaultMode =
    battleViewMode ?? (layoutMode === 'phone-portrait' ? 'radar' : 'card');

  return (
    <>
      {isPhoneBattle ? (
        /* SLIM PHONE BATTLE TOP BAR (max 48px, zero overlap, >=44px tap targets) */
        <header
          data-testid="tophud-phone-battle"
          className="h-12 max-h-[48px] shrink-0 border-b border-slate-800/90 bg-[#0A0F18]/95 px-2 flex items-center justify-between gap-2"
        >
          {/* Left/Middle: Pilot Name + Active Gear (no logo in phone header) */}
          <div className="flex-1 min-w-0 flex items-center justify-center gap-2 text-[13px] leading-none">
            <span className="font-semibold text-slate-100 truncate">
              {formatShortUnitName(pilot.name || 'Vance', 10)}
            </span>
            <span className="text-slate-600 shrink-0">·</span>
            <span className="font-mono-nums font-bold text-amber-400 whitespace-nowrap shrink-0">
              {getClassName(lang, activeGear.classId)} {t('common.levelShort')}
              {activeGear.level}
            </span>
          </div>

          {/* Right: World Clock + Active Events Chip (if any) + Menu Button */}
          <div className="flex items-center gap-1 shrink-0 min-w-0">
            {nationBuffView.totalCount > 0 && (
              <button
                type="button"
                data-testid="tophud-nation-buffs-chip"
                onClick={() => {
                  setEventPanelOpen(false);
                  setNationBuffPanelOpen((v) => !v);
                }}
                aria-expanded={nationBuffPanelOpen}
                aria-label={t('tophud.nationBuffsChip', {
                  count: nationBuffView.totalCount,
                })}
                className="h-8 px-2 inline-flex items-center gap-1 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[12px] font-mono-nums font-bold shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>{nationBuffView.totalCount}</span>
              </button>
            )}
            <span
              data-testid="tophud-world-clock"
              title={
                nextMonthText
                  ? `${nextMonthText} · ${t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })}`
                  : t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })
              }
              className="h-7 px-1.5 rounded-lg border border-sky-500/40 bg-sky-500/12 text-sky-200 text-[10px] font-mono-nums font-semibold inline-flex items-center whitespace-nowrap min-w-0 max-w-[104px]"
            >
              <span className="truncate">{phoneClockText}</span>
            </span>
            {totalActiveEventCount > 0 && (
              <button
                type="button"
                data-testid="tophud-event-chip"
                onClick={() => {
                  setNationBuffPanelOpen(false);
                  setEventNowMs(Date.now());
                  setEventPanelOpen((v) => !v);
                }}
                aria-expanded={eventPanelOpen}
                aria-label={t('eventUi.chipText', {
                  count: totalActiveEventCount,
                })}
                className="h-8 px-2 inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[12px] font-mono-nums font-bold shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{totalActiveEventCount}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="tophud-menu-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label={t('battle.menuTitle')}
              title={t('battle.menuTitle')}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 hover:bg-slate-800 text-slate-200 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>
      ) : layoutMode === 'phone-portrait' && screen !== 'BATTLE' ? (
        /* PHONE TWO-ROW TOP BAR (< md, outside battle) */
        <header
          data-testid="tophud-standard"
          className="relative min-h-[52px] pt-safe shrink-0 border-b border-slate-800/90 bg-[#0A0F18]/95 px-2.5 py-1.5 flex flex-col gap-1.5"
        >
          {/* Row 1: avatar | pilot name, class + level, thin EXP bar | settings button */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                data-testid="tophud-pilot-avatar"
                aria-hidden="true"
                className="w-8 h-8 rounded-full border-2 border-amber-400/80 bg-amber-500/15 text-amber-200 font-display text-sm font-bold inline-flex items-center justify-center shrink-0 select-none"
              >
                {pilotInitial}
              </span>
              <div
                ref={expPopoverRef}
                className="relative flex flex-col justify-center min-w-0 flex-1"
              >
                <div className="flex items-center gap-1.5 min-w-0 leading-tight">
                  <span className="font-semibold text-[13px] text-slate-100 truncate min-w-0">
                    {pilotDisplayName}
                  </span>
                  <span className="font-mono-nums text-[11px] font-bold text-amber-400 whitespace-nowrap shrink-0">
                    {getClassName(lang, activeGear.classId)}{' '}
                    {t('common.levelShort')}
                    {activeGear.level}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="tophud-exp-phone-btn"
                  aria-label={expText}
                  title={expText}
                  aria-expanded={expPopoverOpen}
                  onClick={() => setExpPopoverOpen((v) => !v)}
                  className="w-full max-w-[160px] pt-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
                >
                  <StatBar
                    value={activeGear.exp}
                    max={expNeeded}
                    valueText=""
                    fillClassName="bg-amber-400"
                    trackClassName="bg-slate-800"
                    heightClassName="h-1.5"
                    showTrail={false}
                    title={expText}
                  />
                </button>
                {expPopoverOpen && (
                  <div
                    data-testid="tophud-exp-popover"
                    role="status"
                    className="absolute left-0 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-amber-200 whitespace-nowrap"
                  >
                    {expText}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="tophud-mobile-library-btn"
                onClick={() => setActiveTab('library')}
                aria-label={t('sidebar.library')}
                title={t('sidebar.library')}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'library'
                    ? 'border-amber-400/75 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200'
                }`}
              >
                <BookOpen className="w-5 h-5" />
              </button>
              <button
                type="button"
                data-testid="tophud-settings-btn"
                onClick={() => setSettingsOpen(true)}
                aria-label={t('mobile.settings')}
                title={t('mobile.settingsTitle')}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Row 2: CR | WP | clock | event chip | nation buff chip (strictly single row at 360-430px) */}
          <div className="relative flex flex-nowrap items-center gap-1 pt-1 border-t border-slate-800/70 min-w-0 overflow-hidden">
            <button
              ref={creditsTriggerRef}
              type="button"
              data-testid="tophud-credits"
              aria-expanded={isCreditsInfoOpen}
              aria-label={t('tophud.creditsWalletAria', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              title={t('tophud.creditsWalletTooltip', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              onClick={() => {
                setWpClickOpen(false);
                setCreditsHoverOpen(false);
                setCreditsClickOpen((v) => !v);
              }}
              className="min-h-[44px] px-1 inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono-nums text-[12px] font-semibold text-amber-300">
                {formatCompactHudNumber(pilot.credits, locale)}
              </span>
            </button>

            <button
              ref={wpTriggerRef}
              type="button"
              data-testid="tophud-war-points"
              aria-expanded={wpClickOpen}
              aria-label={t('tophud.wpWalletAria', {
                amount: (pilot.warPoints ?? 0).toLocaleString(locale),
              })}
              title={t('tophud.wpWalletTooltip', {
                amount: (pilot.warPoints ?? 0).toLocaleString(locale),
              })}
              onClick={() => {
                setCreditsClickOpen(false);
                setCreditsHoverOpen(false);
                setWpClickOpen((v) => !v);
              }}
              className="min-h-[44px] px-1 inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-purple-400 rounded"
            >
              <Award className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="font-mono-nums text-[12px] font-semibold text-purple-300">
                {formatCompactHudNumber(pilot.warPoints ?? 0, locale)}
              </span>
            </button>

            <span
              data-testid="tophud-world-clock"
              title={
                nextMonthText
                  ? `${fullClockText} · ${nextMonthText} · ${t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })}`
                  : `${fullClockText} · ${t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })}`
              }
              className="min-h-[30px] px-1.5 py-0.5 rounded-lg border border-sky-500/40 bg-sky-500/12 text-sky-200 text-[10.5px] sm:text-[11px] font-mono-nums font-semibold inline-flex items-center justify-center flex-1 min-w-0 whitespace-nowrap"
            >
              <span className="truncate">{compactClock}</span>
            </span>

            {totalActiveEventCount > 0 && (
              <div ref={eventPopoverRef} className="relative shrink-0">
                <button
                  type="button"
                  data-testid="tophud-event-chip"
                  onClick={() => {
                    setNationBuffPanelOpen(false);
                    setEventNowMs(Date.now());
                    setEventPanelOpen((v) => !v);
                  }}
                  aria-expanded={eventPanelOpen}
                  aria-label={t('eventUi.chipText', {
                    count: totalActiveEventCount,
                  })}
                  className="min-h-[44px] min-w-[44px] px-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[12px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="font-mono-nums font-bold">
                    {totalActiveEventCount}
                  </span>
                </button>
              </div>
            )}

            {nationBuffView.totalCount > 0 && (
              <div ref={nationBuffPopoverRef} className="relative shrink-0">
                <button
                  type="button"
                  data-testid="tophud-nation-buffs-chip"
                  onClick={() => {
                    setEventPanelOpen(false);
                    setNationBuffPanelOpen((v) => !v);
                  }}
                  aria-expanded={nationBuffPanelOpen}
                  aria-label={t('tophud.nationBuffsChip', {
                    count: nationBuffView.totalCount,
                  })}
                  title={t('tophud.nationBuffsChip', {
                    count: nationBuffView.totalCount,
                  })}
                  className="min-h-[44px] min-w-[44px] px-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[12px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span className="font-mono-nums font-bold">
                    {nationBuffView.totalCount}
                  </span>
                </button>
              </div>
            )}

            {isCreditsInfoOpen && (
              <div
                ref={creditsPopoverRef}
                data-testid="tophud-credits-popover"
                role="status"
                className="absolute left-0 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-amber-200 whitespace-nowrap"
              >
                {t('tophud.creditsWalletTooltip', {
                  amount: pilot.credits.toLocaleString(locale),
                })}
              </div>
            )}

            {wpClickOpen && (
              <div
                ref={wpPopoverRef}
                data-testid="tophud-wp-popover"
                role="status"
                className="absolute left-12 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-purple-200 whitespace-nowrap"
              >
                {t('tophud.wpWalletTooltip', {
                  amount: (pilot.warPoints ?? 0).toLocaleString(locale),
                })}
              </div>
            )}
          </div>
        </header>
      ) : isDesktopLikeBar && topBarMode === 'hidden' ? (
        /* HIDDEN TOP BAR HANDLE (>= 768px): small top-edge handle restores top bar */
        <div
          data-testid="tophud-hidden-bar"
          data-topbar-mode="hidden"
          data-nav-bucket={bucket}
          className="h-4 shrink-0 border-b border-slate-800/70 bg-[#0A0F18]/90 flex items-center justify-center relative z-20"
        >
          <button
            type="button"
            data-testid="tophud-restore-btn"
            onClick={() => setTopBarMode('full')}
            aria-label={t('nav.topBarRestore')}
            title={t('nav.topBarRestore')}
            className="relative h-4 px-4 rounded-b border border-t-0 border-slate-700/80 bg-slate-900/95 text-slate-300 hover:text-amber-300 hover:border-amber-400/70 inline-flex items-center justify-center gap-1 text-[10px] leading-none transition-colors cursor-pointer before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-[44px]"
          >
            <PanelTopOpen className="w-3 h-3 shrink-0" />
            <span>{t('nav.topBarRestore')}</span>
          </button>
        </div>
      ) : isDesktopLikeBar && topBarMode === 'mini' ? (
        /* MINI TOP BAR (>= 768px): single ~32px row (name, level, CR, WP, date, settings, switch) */
        <header
          data-testid="tophud-standard"
          data-topbar-mode="mini"
          data-nav-bucket={bucket}
          className="relative h-8 max-h-[32px] shrink-0 border-b border-slate-800/90 bg-[#0A0F18]/95 px-3 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden text-[12px] leading-none">
            <span className="font-semibold text-slate-100 truncate">
              {pilotDisplayName}
            </span>
            <span className="font-mono-nums font-semibold text-amber-400 whitespace-nowrap shrink-0">
              {t('common.levelShort')}
              {activeGear.level}
            </span>
            <button
              ref={creditsTriggerRef}
              type="button"
              data-testid="tophud-credits"
              aria-expanded={isCreditsInfoOpen}
              aria-label={t('tophud.creditsWalletAria', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              title={t('tophud.creditsWalletTooltip', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              onClick={() => setCreditsClickOpen((v) => !v)}
              className="flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 p-0 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
            >
              <Coins className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="font-mono-nums font-semibold text-amber-300">
                {pilot.credits.toLocaleString(locale)}
              </span>
            </button>
            <div
              data-testid="tophud-war-points"
              aria-label={`${t('common.warPoints')}: ${(pilot.warPoints ?? 0).toLocaleString(locale)}`}
              title={t('common.warPoints')}
              className="flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Award className="w-3 h-3 text-purple-400 shrink-0" />
              <span className="font-mono-nums font-semibold text-purple-300">
                {(pilot.warPoints ?? 0).toLocaleString(locale)}
              </span>
            </div>
          </div>

          {isCreditsInfoOpen && (
            <div
              ref={creditsPopoverRef}
              data-testid="tophud-credits-popover"
              role="status"
              className="absolute left-32 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-amber-200 whitespace-nowrap"
            >
              {t('tophud.creditsWalletTooltip', {
                amount: pilot.credits.toLocaleString(locale),
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="tophud-world-clock"
              title={fullClockText}
              className="h-6 px-2 rounded border border-sky-500/40 bg-sky-500/12 text-sky-200 text-[11px] font-mono-nums font-semibold inline-flex items-center whitespace-nowrap shrink-0"
            >
              {narrowDesktopClockText}
            </span>
            {screen === 'BATTLE' && (
              <button
                type="button"
                data-testid="tophud-return-hangar"
                onClick={() => requestExitBattle('HANGAR')}
                className="h-6 px-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-medium text-[11px] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('nav.returnHangar')}
              </button>
            )}
            <button
              type="button"
              data-testid="tophud-settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label={t('mobile.settings')}
              title={t('mobile.settingsTitle')}
              className="h-6 w-6 flex items-center justify-center rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="tophud-mode-btn"
              onClick={cycleTopBarMode}
              aria-label={`${t('nav.topBarModeSwitch')} (${topBarModeLabel})`}
              title={`${t('nav.topBarModeSwitch')} (${topBarModeLabel})`}
              className="h-6 w-6 flex items-center justify-center rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 transition-colors cursor-pointer shrink-0"
            >
              <PanelTopClose className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      ) : (
        /* STANDARD TOP BAR (Hangar / Shop / Tablet & PC Battle) */
        <header
          data-testid="tophud-standard"
          data-topbar-mode="full"
          data-nav-bucket={bucket}
          className={`relative ${
            screen === 'BATTLE' ? 'h-12 max-h-[48px]' : 'min-h-[52px] md:h-14'
          } pt-safe shrink-0 border-b border-slate-800/90 bg-[#0A0F18]/95 px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4`}
        >
          {/* Left: Avatar + Pilot/Gear Lv + EXP bar w/ numbers + CR + WP */}
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1 overflow-hidden">
            <span
              data-testid="tophud-pilot-avatar"
              aria-hidden="true"
              className="w-8 h-8 rounded-full border-2 border-amber-400/80 bg-amber-500/15 text-amber-200 font-display text-sm font-bold inline-flex items-center justify-center shrink-0 select-none"
            >
              {pilotInitial}
            </span>

            {/* Phone Pilot + Gear Lv + thin EXP tap bar (< md) */}
            <div ref={expPopoverRef} className="relative flex md:hidden flex-col justify-center min-w-0">
              <div className="flex items-center gap-1 min-w-0 leading-tight">
                <span className="font-semibold text-[12px] text-slate-100 truncate max-w-[68px]">
                  {pilotDisplayName}
                </span>
                <span className="font-mono-nums text-[11px] font-bold text-amber-400 whitespace-nowrap shrink-0">
                  {getClassName(lang, activeGear.classId).slice(0, 3).toUpperCase()}{' '}
                  {t('common.levelShort')}
                  {activeGear.level}
                </span>
              </div>
              {screen !== 'BATTLE' && (
                <button
                  type="button"
                  data-testid="tophud-exp-phone-btn"
                  aria-label={expText}
                  title={expText}
                  aria-expanded={expPopoverOpen}
                  onClick={() => setExpPopoverOpen((v) => !v)}
                  className="w-20 pt-0.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
                >
                  <StatBar
                    value={activeGear.exp}
                    max={expNeeded}
                    valueText=""
                    fillClassName="bg-amber-400"
                    trackClassName="bg-slate-800"
                    heightClassName="h-1"
                    showTrail={false}
                    title={expText}
                  />
                </button>
              )}
              {expPopoverOpen && screen !== 'BATTLE' && (
                <div
                  data-testid="tophud-exp-popover"
                  role="status"
                  className="absolute left-0 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-amber-200 whitespace-nowrap"
                >
                  {expText}
                </div>
              )}
            </div>

            {/* Desktop/Tablet Pilot + Gear Class Lv + EXP bar w/ numbers (md+) */}
            <div className="hidden md:flex items-center gap-2 whitespace-nowrap min-w-0 shrink-0">
              <span className="font-semibold text-[13px] text-slate-100 whitespace-nowrap shrink-0">
                {pilotDisplayName}
              </span>
              <span className="font-mono-nums text-[13px] font-semibold text-amber-400 whitespace-nowrap shrink-0">
                {getClassName(lang, activeGear.classId)} {t('common.levelShort')}
                {activeGear.level}
              </span>
              {screen !== 'BATTLE' && (
                <div
                  title={expText}
                  className="hidden lg:flex items-center gap-2 shrink-0"
                >
                  <div className="w-24 xl:w-28" title={expText}>
                    <StatBar
                      value={activeGear.exp}
                      max={expNeeded}
                      valueText=""
                      fillClassName="bg-amber-400"
                      trackClassName="bg-slate-800"
                      heightClassName="h-1.5"
                      showTrail={false}
                      title={expText}
                    />
                  </div>
                  <span
                    data-testid="tophud-exp-text"
                    className="hidden xl:inline font-mono-nums text-[11px] text-slate-300 whitespace-nowrap"
                  >
                    {expText}
                  </span>
                </div>
              )}
            </div>

            <button
              ref={creditsTriggerRef}
              type="button"
              data-testid="tophud-credits"
              aria-expanded={isCreditsInfoOpen}
              aria-label={t('tophud.creditsWalletAria', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              title={t('tophud.creditsWalletTooltip', {
                amount: pilot.credits.toLocaleString(locale),
              })}
              onMouseEnter={() => {
                if (layoutMode !== 'phone-portrait') {
                  setCreditsHoverOpen(true);
                }
              }}
              onMouseLeave={() => {
                if (layoutMode !== 'phone-portrait') {
                  setCreditsHoverOpen(false);
                }
              }}
              onClick={() => {
                setCreditsHoverOpen(false);
                setCreditsClickOpen((v) => !v);
              }}
              className="flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 p-0 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono-nums text-[13px] font-semibold text-amber-300">
                {pilot.credits.toLocaleString(locale)}
              </span>
            </button>

            <div
              data-testid="tophud-war-points"
              aria-label={`${t('common.warPoints')}: ${(pilot.warPoints ?? 0).toLocaleString(locale)}`}
              title={t('common.warPoints')}
              className="hidden sm:flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Award className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="font-mono-nums text-[13px] font-semibold text-purple-300">
                {(pilot.warPoints ?? 0).toLocaleString(locale)}
              </span>
            </div>
          </div>
          {isCreditsInfoOpen && (
            <div
              ref={creditsPopoverRef}
              data-testid="tophud-credits-popover"
              role="status"
              className="absolute left-3 sm:left-48 top-full mt-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-[#0D1420]/98 shadow-xl z-50 font-mono-nums text-[11px] text-amber-200 whitespace-nowrap"
            >
              {t('tophud.creditsWalletTooltip', {
                amount: pilot.credits.toLocaleString(locale),
              })}
            </div>
          )}

          {/* Right: World Clock Chip (1 line), Active Event Chip, Return (when in Battle), Admin, Audio & Settings Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            <span
              data-testid="tophud-world-clock"
              title={
                nextMonthText
                  ? `${fullClockText} · ${nextMonthText} · ${t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })}`
                  : `${fullClockText} · ${t('worldClock.tooltip', {
                      preset: clockView.presetName,
                      seconds: worldTime.monthSeconds,
                    })}`
              }
              className="h-7 sm:h-9 px-1.5 sm:px-2.5 rounded-lg md:rounded border border-sky-500/40 bg-sky-500/12 text-sky-200 text-[10px] sm:text-[11px] font-mono-nums inline-flex items-center whitespace-nowrap shrink-0 min-w-0"
            >
              <span className="sm:hidden font-semibold truncate max-w-[130px]">
                {phoneClockText}
              </span>
              <span
                data-testid="tophud-clock-compact"
                className="hidden sm:max-xl:inline text-[11px] font-semibold text-sky-200 whitespace-nowrap"
              >
                {narrowDesktopClockText}
              </span>
              <span className="hidden sm:inline sm:max-xl:hidden text-[11px] font-semibold text-sky-200 whitespace-nowrap">
                {fullClockText}
              </span>
            </span>
            {nationBuffView.totalCount > 0 && (
              <div ref={nationBuffPopoverRef} className="relative">
                <button
                  type="button"
                  data-testid="tophud-nation-buffs-chip"
                  onClick={() => {
                    setEventPanelOpen(false);
                    setNationBuffPanelOpen((v) => !v);
                  }}
                  aria-expanded={nationBuffPanelOpen}
                  aria-label={t('tophud.nationBuffsChip', {
                    count: nationBuffView.totalCount,
                  })}
                  title={t('tophud.nationBuffsChip', {
                    count: nationBuffView.totalCount,
                  })}
                  className="h-8 md:h-9 px-2 sm:px-2.5 rounded-lg md:rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span className="xl:hidden font-mono-nums font-bold">
                    {nationBuffView.totalCount}
                  </span>
                  <span className="hidden xl:inline font-mono-nums">
                    {t('tophud.nationBuffsChip', {
                      count: nationBuffView.totalCount,
                    })}
                  </span>
                </button>

                {nationBuffPanelOpen && layoutMode !== 'phone-portrait' && (
                  <div
                    role="dialog"
                    aria-label={t('nationBuffs.popoverTitle')}
                    data-testid="tophud-nation-buffs-popover"
                    className="absolute right-0 top-full mt-2 w-[min(28rem,92vw)] rounded-xl border border-slate-700 bg-[#0D1420]/98 p-3 shadow-2xl z-50 space-y-2.5"
                  >
                    <div className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      <span>{t('nationBuffs.popoverTitle')}</span>
                    </div>
                    <div className="max-h-[min(70vh,26rem)] overflow-y-auto overflow-x-hidden tactical-scroll pr-0.5">
                      <NationBuffsContent
                        nationBuffView={nationBuffView}
                        iconMods={adminConfig?.iconCatalogMods}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
            {totalActiveEventCount > 0 && (
              <div ref={eventPopoverRef} className="relative">
                <button
                  type="button"
                  data-testid="tophud-event-chip"
                  onClick={() => {
                    setNationBuffPanelOpen(false);
                    setEventNowMs(Date.now());
                    setEventPanelOpen((v) => !v);
                  }}
                  aria-expanded={eventPanelOpen}
                  aria-label={t('eventUi.chipText', {
                    count: totalActiveEventCount,
                  })}
                  className="h-8 md:h-9 px-2 sm:px-2.5 rounded-lg md:rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="xl:hidden font-mono-nums font-bold">
                    {totalActiveEventCount}
                  </span>
                  <span className="hidden xl:inline font-mono-nums">
                    {t('eventUi.chipText', { count: totalActiveEventCount })}
                  </span>
                </button>

                {eventPanelOpen && layoutMode !== 'phone-portrait' && (
                  <div
                    role="dialog"
                    aria-label={t('eventUi.panelTitle')}
                    data-testid="event-hud-popover"
                    className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-700 bg-[#0D1420]/98 p-3 shadow-2xl z-50 space-y-3"
                  >
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('eventUi.panelTitle')}</span>
                    </div>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto">
                      {totalActiveEventCount > 0 && (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            data-testid="event-section-active-toggle"
                            aria-expanded={activeSectionExpanded}
                            onClick={() =>
                              setActiveSectionExpanded((prev) => !prev)
                            }
                            className="w-full min-h-[44px] md:min-h-[34px] px-2 py-1 rounded-lg border border-slate-800/80 bg-slate-900/80 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 min-w-0">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {t('eventUi.activeSectionTitle', {
                                  count: totalActiveEventCount,
                                })}
                              </span>
                            </span>
                            {activeSectionExpanded ? (
                              <ChevronDown
                                className="w-4 h-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="w-4 h-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          {activeSectionExpanded && (
                            <div className="space-y-2.5">
                              {(['world', 'nation', 'base'] as const).map(
                                (layerKey) => {
                                  const layerItems = event3ByLayer[layerKey];
                                  const extraLegacy = legacyExtraActiveEvents.filter(
                                    (ev) =>
                                      (ev.layer ??
                                        (ev.id === SYS_STARTER_SUPPORT_EVENT_ID
                                          ? 'nation'
                                          : 'world')) === layerKey
                                  );
                                  if (
                                    layerItems.length === 0 &&
                                    extraLegacy.length === 0
                                  ) {
                                    return null;
                                  }
                                  return (
                                    <div
                                      key={layerKey}
                                      data-testid={`event-hud-layer-${layerKey}`}
                                      className="space-y-1.5"
                                    >
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-0.5">
                                        {t(`event3.layer.${layerKey}`)}
                                      </div>
                                      {layerItems.map((item) => (
                                        <div
                                          key={item.id}
                                          data-testid={`event-hud-active-${item.rowId}`}
                                          className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 space-y-1"
                                        >
                                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                            <span className="text-xs font-bold text-slate-100 break-words">
                                              {item.name}
                                              {item.scaleName
                                                ? ` (${item.scaleName})`
                                                : ''}
                                            </span>
                                            {item.endDateText && (
                                              <span className="text-[10px] text-slate-400 font-mono-nums shrink-0">
                                                {item.endDateText}
                                              </span>
                                            )}
                                          </div>
                                          {item.placeName && (
                                            <div className="text-[10px] text-sky-300">
                                              {item.placeName}
                                            </div>
                                          )}
                                          {item.effects.length > 0 && (
                                            <ul className="space-y-0.5">
                                              {item.effects.map((ef) => (
                                                <li
                                                  key={ef.key}
                                                  className={`text-[11px] ${
                                                    ef.pending
                                                      ? 'text-slate-400'
                                                      : ef.polarity === 'bad'
                                                        ? 'text-rose-300'
                                                        : 'text-emerald-300'
                                                  }`}
                                                >
                                                  {ef.displayText}
                                                </li>
                                              ))}
                                            </ul>
                                          )}
                                        </div>
                                      ))}
                                      {extraLegacy.map((ev) => {
                                        const icon = getEventCatalogIcon(
                                          ev.iconId
                                        );
                                        return (
                                          <div
                                            key={ev.id}
                                            data-testid={`event-hud-active-${ev.id}`}
                                            className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 space-y-0.5"
                                          >
                                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                              <div className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                  className="material-symbols-outlined text-[16px] leading-none shrink-0"
                                                  style={{ color: icon.color }}
                                                  aria-hidden="true"
                                                >
                                                  {icon.symbol}
                                                </span>
                                                <span className="text-xs font-bold text-slate-100 truncate">
                                                  {getEventLocalizedName(
                                                    ev,
                                                    lang
                                                  )}
                                                </span>
                                              </div>
                                              {ev.winOnly === true && (
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 shrink-0">
                                                  {t('eventUi.winOnlyTag')}
                                                </span>
                                              )}
                                            </div>
                                            {ev.id ===
                                            SYS_STARTER_SUPPORT_EVENT_ID ? (
                                              <>
                                                <div className="text-[11px] text-slate-300 leading-snug">
                                                  {lang === 'en'
                                                    ? ev.descriptionEn ||
                                                      ev.descriptionVi
                                                    : ev.descriptionVi}
                                                </div>
                                                <div
                                                  data-testid="event-hud-starter-support-cap"
                                                  className="text-[10px] text-slate-400"
                                                >
                                                  {t(
                                                    'eventUi.starterSupportCapLine',
                                                    {
                                                      maxLevel:
                                                        getStarterSupportMaxLevel(
                                                          adminConfig.starterSupport,
                                                          getEffectiveStarterSupportWorldLevel(
                                                            pilot,
                                                            adminConfig
                                                          )
                                                        ),
                                                      gearLevel:
                                                        pilot.gears?.[
                                                          pilot.activeGearId
                                                        ]?.level ?? 1,
                                                    }
                                                  )}
                                                </div>
                                              </>
                                            ) : (
                                              <>
                                                <div className="text-[11px] text-amber-200/90">
                                                  {formatEventModifiersWords(
                                                    ev.modifiers,
                                                    lang
                                                  )}
                                                </div>
                                                {(() => {
                                                  const remText =
                                                    formatEventRemainingText(
                                                      ev,
                                                      pilot.eventState,
                                                      lang,
                                                      eventNowMs,
                                                      eventTimezone,
                                                      {
                                                        pilot,
                                                        adminConfig,
                                                        showAdditionalInfo,
                                                      }
                                                    );
                                                  return remText ? (
                                                    <div className="text-[10px] text-slate-400">
                                                      {remText}
                                                    </div>
                                                  ) : null;
                                                })()}
                                                {showAdditionalInfo &&
                                                  ev.duration.kind ===
                                                    'worldMonths' &&
                                                  (ev.duration.cooldownMonths >
                                                    0 ||
                                                    ev.duration.repeat ===
                                                      false) && (
                                                    <div className="text-[10px] text-slate-400">
                                                      {t('eventUi.cycleLine', {
                                                        active:
                                                          ev.duration
                                                            .activeMonths,
                                                        cooldown:
                                                          ev.duration
                                                            .cooldownMonths,
                                                      })}
                                                    </div>
                                                  )}
                                              </>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                }
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {upcomingEvents.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 space-y-1.5">
                          <button
                            type="button"
                            data-testid="event-section-upcoming-toggle"
                            aria-expanded={upcomingSectionExpanded}
                            onClick={() =>
                              setUpcomingSectionExpanded((prev) => !prev)
                            }
                            className="w-full min-h-[44px] md:min-h-[34px] px-2 py-1 rounded-lg border border-slate-800/80 bg-slate-900/80 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300 min-w-0">
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {t('eventUi.upcomingSectionTitle', {
                                  count: upcomingEvents.length,
                                })}
                              </span>
                            </span>
                            {upcomingSectionExpanded ? (
                              <ChevronDown
                                className="w-4 h-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="w-4 h-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          {upcomingSectionExpanded && (
                            <div className="space-y-1.5">
                              {upcomingEvents.map(({ event: ev, msUntil }) => {
                                const icon = getEventCatalogIcon(ev.iconId);
                                const isWorldUpcoming =
                                  ev.duration.kind === 'worldMonths' ||
                                  getEventStartGate(
                                    ev,
                                    worldDay,
                                    worldTime.daysPerMonth
                                  ).waiting;
                                return (
                                  <div
                                    key={ev.id}
                                    data-testid={`event-hud-upcoming-${ev.id}`}
                                    className="p-2 rounded-lg border border-slate-800/80 bg-slate-950/60 space-y-0.5"
                                  >
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                      <span className="inline-flex items-center gap-1.5 min-w-0">
                                        <span
                                          className="material-symbols-outlined text-[15px] leading-none shrink-0"
                                          style={{ color: icon.color }}
                                          aria-hidden="true"
                                        >
                                          {icon.symbol}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-200 truncate">
                                          {getEventLocalizedName(ev, lang)}
                                        </span>
                                      </span>
                                      <span
                                        className={`text-[10px] text-sky-300 ${
                                          isWorldUpcoming
                                            ? 'min-w-0 break-words'
                                            : 'shrink-0'
                                        }`}
                                      >
                                        {isWorldUpcoming
                                          ? formatEventRemainingText(
                                              ev,
                                              pilot.eventState,
                                              lang,
                                              eventNowMs,
                                              eventTimezone,
                                              {
                                                pilot,
                                                adminConfig,
                                                showAdditionalInfo,
                                              }
                                            )
                                          : t('eventUi.startsIn', {
                                              time: formatDurationHuman(
                                                msUntil,
                                                lang
                                              ),
                                            })}
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      {formatEventModifiersWords(
                                        ev.modifiers,
                                        lang
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {screen === 'BATTLE' && (
              <button
                type="button"
                data-testid="tophud-return-hangar"
                onClick={() => requestExitBattle('HANGAR')}
                className="min-h-[40px] md:min-h-0 md:h-9 px-2.5 sm:px-3.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-medium text-[13px] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('nav.returnHangar')}
              </button>
            )}

            {showAdminBtn && (
              <button
                type="button"
                data-testid="tophud-admin-btn"
                onClick={toggleAdminPanel}
                aria-label={t('admin.title')}
                title={t('admin.title')}
                className="hidden md:flex md:h-9 md:w-9 items-center justify-center rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 cursor-pointer shrink-0 transition-colors"
              >
                <Sliders className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t('common.unmuteTitle') : t('common.muteTitle')}
              title={muted ? t('common.unmuteTitle') : t('common.muteTitle')}
              className="hidden md:flex h-9 w-9 items-center justify-center rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-slate-100 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              data-testid="tophud-settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label={t('mobile.settings')}
              title={t('mobile.settingsTitle')}
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:h-9 md:w-9 xl:w-auto xl:px-2.5 flex items-center justify-center gap-1.5 rounded-lg md:rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-5 h-5 md:w-4 md:h-4" />
              <span className="hidden xl:inline text-[12px] font-semibold">
                {t('fx.sectionTitle')}
              </span>
            </button>

            <button
              type="button"
              data-testid="tophud-mode-btn"
              onClick={cycleTopBarMode}
              aria-label={`${t('nav.topBarModeSwitch')} (${topBarModeLabel})`}
              title={`${t('nav.topBarModeSwitch')} (${topBarModeLabel})`}
              className="hidden md:flex h-9 w-9 items-center justify-center rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 transition-colors cursor-pointer shrink-0"
            >
              <PanelTopClose className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Leave Battle Confirmation Dialog */}
      {leaveConfirmDest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-battle-dialog-title"
          data-testid="leave-battle-dialog"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0D1420] p-4 space-y-4 shadow-2xl">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-300">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h2
                  id="leave-battle-dialog-title"
                  className="font-display text-[20px] font-bold text-slate-50 leading-tight"
                >
                  {t('battle.leaveTitle')}
                </h2>
              </div>
              <p className="text-[13px] text-slate-300 leading-relaxed">
                {t('battle.leaveMessage')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="leave-battle-cancel"
                onClick={() => setLeaveConfirmDest(null)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[13px] cursor-pointer"
              >
                {t('battle.leaveCancel')}
              </button>
              <button
                type="button"
                data-testid="leave-battle-confirm"
                onClick={confirmExitBattle}
                className="min-h-[44px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-[13px] cursor-pointer"
              >
                {t('battle.leaveConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Settings & Quick Actions Bottom Sheet */}
      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        size="large"
        title={screen === 'BATTLE' ? t('battle.menuTitle') : t('mobile.settingsTitle')}
        subtitle={`${pilot.name || 'Vance'} · ${getClassName(
          lang,
          activeGear.classId
        )} ${t('common.levelShort')}${activeGear.level}`}
      >
        <div className="space-y-4">
          {/* Quick Resource Readout */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/70">
              <div className="text-[12px] text-slate-400">{t('common.credits')}</div>
              <div className="font-mono-nums text-[15px] font-bold text-amber-300 mt-0.5">
                {pilot.credits.toLocaleString()} CR
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/70">
              <div className="text-[12px] text-slate-400">
                {t('common.warPoints')}
              </div>
              <div className="font-mono-nums text-[15px] font-bold text-purple-300 mt-0.5 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-400" />
                {(pilot.warPoints ?? 0).toLocaleString()} {t('common.wpShort')}
              </div>
            </div>
          </div>

          {/* Language Toggle Row */}
          <div className="flex items-center justify-between p-3 rounded-lg border border-slate-800 bg-slate-900/50">
            <span className="text-[13px] font-medium text-slate-300">
              Language / Ngôn ngữ
            </span>
            <LanguageToggle />
          </div>

          {/* Combat View Preference */}
          <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 space-y-2">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
              {t('battle.viewModeLabel')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBattleViewMode('radar')}
                className={`min-h-[44px] px-3 rounded-lg border text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                  effectiveDefaultMode === 'radar'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <Radar className="w-4 h-4" />
                <span>{t('battle.viewRadar')}</span>
              </button>
              <button
                type="button"
                onClick={() => setBattleViewMode('card')}
                className={`min-h-[44px] px-3 rounded-lg border text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                  effectiveDefaultMode === 'card'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>{t('battle.viewCard')}</span>
              </button>
            </div>
          </div>

          {/* Effects Settings (Full/Compact/Off, Reduced Motion, Status Labels, Debug & Test Preview) */}
          <EffectsSettingsPanel />

          {/* Cloud Save (PIN-encrypted cross-device sync) */}
          <CloudSaveSection />

          {/* Portable Save Export / Import with Optional PIN */}
          <SaveTransferSection />

          {/* Utility Buttons */}
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="min-h-[44px] px-3.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[13px] font-medium flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                {muted ? (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
                <span>
                  {muted ? t('common.audioMuted') : t('common.audioOn')}
                </span>
              </span>
            </button>

            {screen === 'BATTLE' && (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  requestExitBattle('HANGAR');
                }}
                className="min-h-[44px] px-3.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-200 text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-red-400" />
                <span>{t('nav.returnHangar')}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="tophud-settings-brand-logo"
              onClick={() => {
                setSettingsOpen(false);
                handleBrandTap();
              }}
              className="min-h-[44px] px-3.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[13px] font-medium flex items-center gap-2.5 cursor-pointer"
            >
              <Home className="w-4 h-4 text-slate-400" />
              <span className="font-display tracking-wider">{t('app.title')}</span>
            </button>

            {ENABLE_ADMIN_CP && (
              <div className="pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  data-testid="tophud-settings-admin-btn"
                  onClick={() => {
                    setSettingsOpen(false);
                    toggleAdminPanel();
                  }}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-800/80 bg-slate-950/60 hover:bg-slate-900 text-slate-400 hover:text-slate-200 text-[12px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Sliders className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t('statusUi.adminBtnMuted')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </BottomSheet>

      {/* Phone Active & Upcoming Events Bottom Sheet */}
      {layoutMode === 'phone-portrait' && (
        <BottomSheet
          open={eventPanelOpen}
          onClose={() => setEventPanelOpen(false)}
          size="default"
          title={t('eventUi.panelTitle')}
        >
          <div className="space-y-3" data-testid="event-hud-popover">
            {totalActiveEventCount > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="event-section-active-toggle"
                  aria-expanded={activeSectionExpanded}
                  onClick={() => setActiveSectionExpanded((prev) => !prev)}
                  className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-800/80 bg-slate-900/80 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t('eventUi.activeSectionTitle', {
                        count: totalActiveEventCount,
                      })}
                    </span>
                  </span>
                  {activeSectionExpanded ? (
                    <ChevronDown
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {activeSectionExpanded &&
                  (['world', 'nation', 'base'] as const).map((layerKey) => {
                    const layerItems = event3ByLayer[layerKey];
                    const extraLegacy = legacyExtraActiveEvents.filter(
                      (ev) =>
                        (ev.layer ??
                          (ev.id === SYS_STARTER_SUPPORT_EVENT_ID
                            ? 'nation'
                            : 'world')) === layerKey
                    );
                    if (layerItems.length === 0 && extraLegacy.length === 0) {
                      return null;
                    }
                    return (
                      <div
                        key={layerKey}
                        data-testid={`event-hud-layer-${layerKey}`}
                        className="space-y-1.5"
                      >
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-0.5">
                          {t(`event3.layer.${layerKey}`)}
                        </div>
                        {layerItems.map((item) => (
                          <div
                            key={item.id}
                            data-testid={`event-hud-active-${item.rowId}`}
                            className="p-2.5 rounded-lg border border-slate-800 bg-slate-900/70 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-sm font-bold text-slate-100 break-words">
                                {item.name}
                                {item.scaleName ? ` (${item.scaleName})` : ''}
                              </span>
                              {item.endDateText && (
                                <span className="text-[11px] text-slate-400 font-mono-nums shrink-0">
                                  {item.endDateText}
                                </span>
                              )}
                            </div>
                            {item.placeName && (
                              <div className="text-xs text-sky-300">
                                {item.placeName}
                              </div>
                            )}
                            {item.effects.length > 0 && (
                              <ul className="space-y-0.5">
                                {item.effects.map((ef) => (
                                  <li
                                    key={ef.key}
                                    className={`text-xs ${
                                      ef.pending
                                        ? 'text-slate-400'
                                        : ef.polarity === 'bad'
                                          ? 'text-rose-300'
                                          : 'text-emerald-300'
                                    }`}
                                  >
                                    {ef.displayText}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                        {extraLegacy.map((ev) => {
                          const icon = getEventCatalogIcon(ev.iconId);
                          return (
                            <div
                              key={ev.id}
                              data-testid={`event-hud-active-${ev.id}`}
                              className="p-2.5 rounded-lg border border-slate-800 bg-slate-900/70 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="material-symbols-outlined text-[18px] leading-none shrink-0"
                                    style={{ color: icon.color }}
                                    aria-hidden="true"
                                  >
                                    {icon.symbol}
                                  </span>
                                  <span className="text-sm font-bold text-slate-100 truncate">
                                    {getEventLocalizedName(ev, lang)}
                                  </span>
                                </div>
                                {ev.winOnly === true && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 shrink-0">
                                    {t('eventUi.winOnlyTag')}
                                  </span>
                                )}
                              </div>
                              {ev.id === SYS_STARTER_SUPPORT_EVENT_ID ? (
                                <>
                                  <div className="text-xs text-slate-300 leading-snug">
                                    {lang === 'en'
                                      ? ev.descriptionEn || ev.descriptionVi
                                      : ev.descriptionVi}
                                  </div>
                                  <div
                                    data-testid="event-hud-starter-support-cap"
                                    className="text-[11px] text-slate-400"
                                  >
                                    {t('eventUi.starterSupportCapLine', {
                                      maxLevel: getStarterSupportMaxLevel(
                                        adminConfig.starterSupport,
                                        getEffectiveStarterSupportWorldLevel(
                                          pilot,
                                          adminConfig
                                        )
                                      ),
                                      gearLevel:
                                        pilot.gears?.[pilot.activeGearId]
                                          ?.level ?? 1,
                                    })}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-xs text-amber-200/90">
                                    {formatEventModifiersWords(
                                      ev.modifiers,
                                      lang
                                    )}
                                  </div>
                                  {(() => {
                                    const remText = formatEventRemainingText(
                                      ev,
                                      pilot.eventState,
                                      lang,
                                      eventNowMs,
                                      eventTimezone,
                                      {
                                        pilot,
                                        adminConfig,
                                        showAdditionalInfo,
                                      }
                                    );
                                    return remText ? (
                                      <div className="text-[11px] text-slate-400">
                                        {remText}
                                      </div>
                                    ) : null;
                                  })()}
                                  {showAdditionalInfo &&
                                    ev.duration.kind === 'worldMonths' &&
                                    (ev.duration.cooldownMonths > 0 ||
                                      ev.duration.repeat === false) && (
                                      <div className="text-[11px] text-slate-400">
                                        {t('eventUi.cycleLine', {
                                          active: ev.duration.activeMonths,
                                          cooldown: ev.duration.cooldownMonths,
                                        })}
                                      </div>
                                    )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
              </div>
            )}

            {upcomingEvents.length > 0 && (
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <button
                  type="button"
                  data-testid="event-section-upcoming-toggle"
                  aria-expanded={upcomingSectionExpanded}
                  onClick={() => setUpcomingSectionExpanded((prev) => !prev)}
                  className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-800/80 bg-slate-900/80 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300 min-w-0">
                    <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t('eventUi.upcomingSectionTitle', {
                        count: upcomingEvents.length,
                      })}
                    </span>
                  </span>
                  {upcomingSectionExpanded ? (
                    <ChevronDown
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {upcomingSectionExpanded &&
                  upcomingEvents.map(({ event: ev, msUntil }) => {
                    const icon = getEventCatalogIcon(ev.iconId);
                    const isWorldUpcoming =
                      ev.duration.kind === 'worldMonths' ||
                      getEventStartGate(ev, worldDay, worldTime.daysPerMonth)
                        .waiting;
                    return (
                      <div
                        key={ev.id}
                        data-testid={`event-hud-upcoming-${ev.id}`}
                        className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-950/60 space-y-1"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className="material-symbols-outlined text-[16px] leading-none shrink-0"
                              style={{ color: icon.color }}
                              aria-hidden="true"
                            >
                              {icon.symbol}
                            </span>
                            <span className="text-xs font-semibold text-slate-200 truncate">
                              {getEventLocalizedName(ev, lang)}
                            </span>
                          </span>
                          <span
                            className={`text-[11px] text-sky-300 ${
                              isWorldUpcoming
                                ? 'min-w-0 break-words'
                                : 'shrink-0'
                            }`}
                          >
                            {isWorldUpcoming
                              ? formatEventRemainingText(
                                  ev,
                                  pilot.eventState,
                                  lang,
                                  eventNowMs,
                                  eventTimezone,
                                  { pilot, adminConfig, showAdditionalInfo }
                                )
                              : t('eventUi.startsIn', {
                                  time: formatDurationHuman(msUntil, lang),
                                })}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {formatEventModifiersWords(ev.modifiers, lang)}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </BottomSheet>
      )}

      {/* Mobile Portrait Nation Buffs BottomSheet */}
      {nationBuffPanelOpen &&
        layoutMode === 'phone-portrait' &&
        nationBuffView.totalCount > 0 && (
          <BottomSheet
            open={nationBuffPanelOpen}
            onClose={() => setNationBuffPanelOpen(false)}
            title={t('nationBuffs.popoverTitle')}
            testId="tophud-nation-buffs-popover"
            size="large"
          >
            <div className="min-w-0 overflow-x-hidden">
              <NationBuffsContent
                nationBuffView={nationBuffView}
                iconMods={adminConfig?.iconCatalogMods}
              />
            </div>
          </BottomSheet>
        )}
    </>
  );
}
