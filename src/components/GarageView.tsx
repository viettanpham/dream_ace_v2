import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Minus,
  Pencil,
  Plus,
  Radar,
  RotateCcw,
} from 'lucide-react';
import { AircraftHubTabs } from './HubTabBars';
import { BALANCE_CONFIG } from '../data/balance';
import {
  EMPTY_STAT_BLOCK,
  MECH_CLASSES,
  STAT_KEYS,
} from '../data/classes';
import { getCatalogRow } from '../data/iconCatalog';
import {
  sumGearEquipmentStats,
  sumGearSpecialTraits,
} from '../engine/equipment';
import {
  applyPilotBuffsToPassives,
  getGearPassiveBonuses,
} from '../engine/skills';
import {
  getStatBreakdown,
  type StatSourceBreakdown,
} from '../engine/statBreakdown';
import {
  calculateDerivedStats,
  calculateEffectiveStats,
  getExpForNextLevel,
  getTotalSpentPoints,
} from '../engine/stats';
import {
  getClassName,
  getStatDesc,
  getStatLabel,
  getStatShort,
  useI18n,
} from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type { IconCatalogModRow, StatBlock, StatKey } from '../types/game';
import { soundFx } from '../utils/sound';
import { BottomSheet } from './BottomSheet';
import { FighterSvg } from './FighterSvg';
import { FormationEditor } from './FormationEditor';
import { ClassIcon } from './GameIcons';
import { StatBar } from './StatBar';

type StatSourceKey = Exclude<keyof StatSourceBreakdown, 'total'>;

interface StatSourceMeta {
  key: StatSourceKey;
  color: string;
  labelKey: TranslationKey;
  shortKey: TranslationKey;
}

const STAT_SOURCES: readonly StatSourceMeta[] = [
  {
    key: 'base',
    color: '#94a3b8',
    labelKey: 'garage.source.base',
    shortKey: 'garage.source.baseShort',
  },
  {
    key: 'levelGrowth',
    color: '#38bdf8',
    labelKey: 'garage.source.levelGrowth',
    shortKey: 'garage.source.levelGrowthShort',
  },
  {
    key: 'allocated',
    color: '#a78bfa',
    labelKey: 'garage.source.allocated',
    shortKey: 'garage.source.allocatedShort',
  },
  {
    key: 'equipment',
    color: '#fbbf24',
    labelKey: 'garage.source.equipment',
    shortKey: 'garage.source.equipmentShort',
  },
  {
    key: 'other',
    color: '#f472b6',
    labelKey: 'garage.source.other',
    shortKey: 'garage.source.otherShort',
  },
] as const;

const HOLD_INITIAL_DELAY_MS = 400;
const HOLD_REPEAT_SLOW_MS = 120;
const HOLD_ACCEL_DELAY_MS = 1200;
const HOLD_REPEAT_FAST_MS = 60;

function useIsPhoneViewport(): boolean {
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsPhone(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isPhone;
}

interface DerivedStatRowItem {
  key: string;
  label: string;
  cur: number;
  prev: number;
  suffix?: string;
  color: string;
  iconId?: string;
  title?: string;
  testId?: string;
}

function formatDerivedValue(val: number, suffix?: string): string {
  const num = Number.isInteger(val) ? val : Number(val.toFixed(2));
  return `${num.toLocaleString()}${suffix ?? ''}`;
}

function DerivedStatIcon({
  iconId,
  mods,
}: {
  iconId?: string;
  mods?: readonly IconCatalogModRow[] | null;
}) {
  if (!iconId) return null;
  const row = getCatalogRow(iconId, mods) ?? null;
  if (!row) return null;
  if (Array.isArray(row.layers) && row.layers.length > 0) {
    return (
      <span
        className="relative inline-flex items-center justify-center w-4 h-4 shrink-0"
        aria-hidden="true"
      >
        {row.layers.map((layer, idx) => (
          <span
            key={`${row.id}-layer-${idx}`}
            className="material-symbols-outlined absolute inset-0 flex items-center justify-center leading-none select-none"
            style={{
              fontSize: '16px',
              color: layer.color,
              opacity: layer.opacity ?? 1,
            }}
          >
            {layer.symbol}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span
      className="material-symbols-outlined w-4 h-4 inline-flex items-center justify-center leading-none select-none shrink-0"
      style={{ fontSize: '16px', color: row.color }}
      aria-hidden="true"
    >
      {row.symbol}
    </span>
  );
}

export function GarageView() {
  const { lang, t } = useI18n();
  const isPhone = useIsPhoneViewport();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setPilotName = useGameStore((s) => s.setPilotName);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const commitStatAllocations = useGameStore((s) => s.commitStatAllocations);
  const resetStatAllocations = useGameStore((s) => s.resetStatAllocations);

  const [pending, setPending] = useState<StatBlock>({ ...EMPTY_STAT_BLOCK });
  const [showStatDetails, setShowStatDetails] = useState(false);
  const [expandedStatKey, setExpandedStatKey] = useState<StatKey | null>(null);
  const [sheetStatKey, setSheetStatKey] = useState<StatKey | null>(null);
  const [derivedOpen, setDerivedOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const derivedUserToggledRef = useRef(false);

  useEffect(() => {
    if (!derivedUserToggledRef.current) {
      setDerivedOpen(!isPhone);
    }
  }, [isPhone]);

  const activeGear = pilot.gears[pilot.activeGearId];
  const activeClass = MECH_CLASSES[activeGear.classId];

  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const unspentRef = useRef(activeGear.unspentPoints);
  unspentRef.current = activeGear.unspentPoints;
  const [headerInfoOpen, setHeaderInfoOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [activePanel, setActivePanel] = useState<'alloc' | 'formation'>('alloc');

  const holdDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdAccelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pointerHandledRef = useRef<{ key: StatKey; dir: 1 | -1 } | null>(null);

  const clearHoldTimers = useCallback(() => {
    if (holdDelayTimerRef.current !== null) {
      clearTimeout(holdDelayTimerRef.current);
      holdDelayTimerRef.current = null;
    }
    if (holdAccelTimerRef.current !== null) {
      clearTimeout(holdAccelTimerRef.current);
      holdAccelTimerRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleWindowBlur = () => {
      clearHoldTimers();
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      clearHoldTimers();
    };
  }, [clearHoldTimers]);

  const pendingTotal = STAT_KEYS.reduce((sum, key) => sum + pending[key], 0);
  const remainingPoints = activeGear.unspentPoints - pendingTotal;
  const spentTotal = getTotalSpentPoints(activeGear.allocatedPoints);

  const activeNextExp = getExpForNextLevel(activeGear.level);

  const equipBonuses = useMemo(
    () =>
      sumGearEquipmentStats(
        activeGear,
        pilot.inventory,
        adminConfig,
        pilot.warehouse
      ),
    [activeGear, pilot.inventory, adminConfig, pilot.warehouse]
  );

  const equipTraits = useMemo(
    () =>
      sumGearSpecialTraits(
        activeGear,
        pilot.inventory,
        adminConfig,
        pilot.warehouse
      ),
    [activeGear, pilot.inventory, adminConfig, pilot.warehouse]
  );

  const passiveBonuses = useMemo(
    () =>
      applyPilotBuffsToPassives(
        getGearPassiveBonuses(activeGear, adminConfig),
        pilot.activeBuffs,
        adminConfig
      ),
    [activeGear, pilot.activeBuffs, adminConfig]
  );

  const currentStats = useMemo(
    () =>
      calculateEffectiveStats(
        activeGear.classId,
        activeGear.level,
        activeGear.allocatedPoints,
        EMPTY_STAT_BLOCK,
        equipBonuses,
        equipTraits,
        passiveBonuses
      ),
    [activeGear, equipBonuses, equipTraits, passiveBonuses]
  );

  const previewStats = useMemo(
    () =>
      calculateEffectiveStats(
        activeGear.classId,
        activeGear.level,
        activeGear.allocatedPoints,
        pending,
        equipBonuses,
        equipTraits,
        passiveBonuses
      ),
    [activeGear, pending, equipBonuses, equipTraits, passiveBonuses]
  );

  const statBreakdown = useMemo(
    () =>
      getStatBreakdown(
        activeGear,
        equipBonuses,
        equipTraits,
        passiveBonuses,
        pending
      ),
    [activeGear, equipBonuses, equipTraits, passiveBonuses, pending]
  );

  const currentDerived = useMemo(
    () =>
      calculateDerivedStats(
        activeGear.classId,
        activeGear.level,
        currentStats,
        equipTraits,
        passiveBonuses
      ),
    [activeGear.classId, activeGear.level, currentStats, equipTraits, passiveBonuses]
  );

  const previewDerived = useMemo(
    () =>
      calculateDerivedStats(
        activeGear.classId,
        activeGear.level,
        previewStats,
        equipTraits,
        passiveBonuses
      ),
    [activeGear.classId, activeGear.level, previewStats, equipTraits, passiveBonuses]
  );

  const applyStep = useCallback((key: StatKey, delta: number): boolean => {
    const currentPending = pendingRef.current;
    const currentPendingTotal = STAT_KEYS.reduce(
      (sum, statKey) => sum + currentPending[statKey],
      0
    );
    const currentRemaining = unspentRef.current - currentPendingTotal;

    let actualDelta = 0;
    if (delta > 0) {
      if (currentRemaining <= 0) return false;
      actualDelta = Math.min(delta, currentRemaining);
    } else if (delta < 0) {
      if (currentPending[key] <= 0) return false;
      actualDelta = -Math.min(-delta, currentPending[key]);
    }
    if (actualDelta === 0) return false;

    const nextPending: StatBlock = {
      ...currentPending,
      [key]: Math.max(0, currentPending[key] + actualDelta),
    };
    pendingRef.current = nextPending;
    setPending(nextPending);
    return true;
  }, []);

  const handleStepPointerDown = (
    key: StatKey,
    dir: 1 | -1,
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearHoldTimers();
    pointerHandledRef.current = { key, dir };

    const didStep = applyStep(key, dir);
    if (!didStep) return;
    soundFx.playClick();

    holdDelayTimerRef.current = setTimeout(() => {
      const repeatOk = applyStep(key, dir);
      if (!repeatOk) {
        clearHoldTimers();
        return;
      }
      holdIntervalRef.current = setInterval(() => {
        if (!applyStep(key, dir)) {
          clearHoldTimers();
        }
      }, HOLD_REPEAT_SLOW_MS);
    }, HOLD_INITIAL_DELAY_MS);

    holdAccelTimerRef.current = setTimeout(() => {
      if (holdIntervalRef.current !== null) {
        clearInterval(holdIntervalRef.current);
        holdIntervalRef.current = null;
      }
      holdIntervalRef.current = setInterval(() => {
        if (!applyStep(key, dir)) {
          clearHoldTimers();
        }
      }, HOLD_REPEAT_FAST_MS);
    }, HOLD_ACCEL_DELAY_MS);
  };

  const handleStepPointerEnd = (resetHandled = false) => {
    clearHoldTimers();
    if (resetHandled) {
      pointerHandledRef.current = null;
    }
  };

  const handleStepClick = (key: StatKey, dir: 1 | -1) => {
    if (
      pointerHandledRef.current &&
      pointerHandledRef.current.key === key &&
      pointerHandledRef.current.dir === dir
    ) {
      pointerHandledRef.current = null;
      return;
    }
    pointerHandledRef.current = null;
    if (applyStep(key, dir)) {
      soundFx.playClick();
    }
  };

  const handleQuickAdd = (key: StatKey, amount: number) => {
    clearHoldTimers();
    if (amount <= 0) return;
    if (applyStep(key, amount)) {
      soundFx.playClick();
    }
  };

  const handleConfirmAllocation = () => {
    clearHoldTimers();
    if (pendingTotal <= 0) return;
    commitStatAllocations(pending);
    setPending({ ...EMPTY_STAT_BLOCK });
  };

  const handleRespec = () => {
    clearHoldTimers();
    resetStatAllocations();
    setPending({ ...EMPTY_STAT_BLOCK });
  };

  const formatBreakdownFormula = useCallback(
    (entry: StatSourceBreakdown): string => {
      const terms = STAT_SOURCES.map((src, index) => {
        const value = entry[src.key];
        const label = t(src.labelKey);
        if (index === 0) return `${label} ${value}`;
        if (value < 0) return `- ${label} ${Math.abs(value)}`;
        return `+ ${label} ${value}`;
      });
      return `${terms.join(' ')} = ${entry.total}`;
    },
    [t]
  );

  const handleToggleBreakdownRow = (key: StatKey) => {
    soundFx.playClick();
    if (isPhone) {
      setSheetStatKey(key);
      return;
    }
    setExpandedStatKey((prev) => (prev === key ? null : key));
  };

  const activeGearDisplayName =
    pilot.name.trim() || getClassName(lang, activeGear.classId);

  const curAcc = currentDerived.accuracyPct ?? 0;
  const prevAcc = previewDerived.accuracyPct ?? 0;

  const passiveGroupRows: DerivedStatRowItem[] = (
    [
      {
        key: 'healPowerPct',
        label: t('derived.healPower'),
        cur: currentDerived.healPowerPct ?? 0,
        prev: previewDerived.healPowerPct ?? 0,
        suffix: '%',
        color: 'text-emerald-300',
        iconId: 'BF21',
      },
      {
        key: 'hpRegenPctAdd',
        label: t('derived.hpRegenPctAdd'),
        cur: currentDerived.hpRegenPctAdd ?? 0,
        prev: previewDerived.hpRegenPctAdd ?? 0,
        suffix: '%',
        color: 'text-emerald-300',
        iconId: 'BF09',
      },
      {
        key: 'shieldPowerPct',
        label: t('derived.shieldPower'),
        cur: currentDerived.shieldPowerPct ?? 0,
        prev: previewDerived.shieldPowerPct ?? 0,
        suffix: '%',
        color: 'text-sky-300',
        iconId: 'BF22',
      },
      {
        key: 'shieldRegenPctAdd',
        label: t('derived.shieldRegenPctAdd'),
        cur: currentDerived.shieldRegenPctAdd ?? 0,
        prev: previewDerived.shieldRegenPctAdd ?? 0,
        suffix: '%',
        color: 'text-sky-300',
        iconId: 'BF10',
      },
      {
        key: 'executeDmgPct',
        label: t('derived.executeDmg'),
        cur: currentDerived.executeDmgPct ?? 0,
        prev: previewDerived.executeDmgPct ?? 0,
        suffix: '%',
        color: 'text-rose-300',
      },
      {
        key: 'lastStandDefPct',
        label: t('derived.lastStandDef'),
        cur: currentDerived.lastStandDefPct ?? 0,
        prev: previewDerived.lastStandDefPct ?? 0,
        suffix: '%',
        color: 'text-amber-300',
      },
      {
        key: 'overhealToShieldPct',
        label: t('derived.overhealToShield'),
        cur: currentDerived.overhealToShieldPct ?? 0,
        prev: previewDerived.overhealToShieldPct ?? 0,
        suffix: '%',
        color: 'text-cyan-300',
      },
      {
        key: 'passiveSkillDmgPct',
        label: t('derived.passiveSkillDmg'),
        cur: Number(((currentDerived.passiveSkillDmgPct ?? 0) * 100).toFixed(2)),
        prev: Number(((previewDerived.passiveSkillDmgPct ?? 0) * 100).toFixed(2)),
        suffix: '%',
        color: 'text-purple-300',
      },
    ] as DerivedStatRowItem[]
  ).filter((row) => row.cur !== 0 || row.prev !== 0);

  const derivedGroups: Array<{
    key: 'survival' | 'offense' | 'energySpeed' | 'passive';
    title: string;
    rows: DerivedStatRowItem[];
  }> = [
    {
      key: 'survival',
      title: t('derived.group.survival'),
      rows: [
        {
          key: 'hp',
          label: t('derived.maxHp'),
          cur: currentDerived.maxHp,
          prev: previewDerived.maxHp,
          color: 'text-emerald-400',
          iconId: 'SS01',
        },
        {
          key: 'shield',
          label: t('derived.maxShield'),
          cur: currentDerived.maxShield,
          prev: previewDerived.maxShield,
          color: 'text-sky-400',
          iconId: 'BS05',
        },
        {
          key: 'dodge',
          label: t('derived.dodge'),
          cur: currentDerived.dodgeChance,
          prev: previewDerived.dodgeChance,
          suffix: '%',
          color: 'text-teal-300',
          iconId: 'BS06',
        },
      ],
    },
    {
      key: 'offense',
      title: t('derived.group.offense'),
      rows: [
        {
          key: 'crit',
          label: t('derived.crit'),
          cur: currentDerived.critChance,
          prev: previewDerived.critChance,
          suffix: '%',
          color: 'text-amber-300',
          iconId: 'SS04',
        },
        {
          key: 'critDamagePct',
          label: t('derived.critDamage'),
          cur: currentDerived.critDamagePct ?? 0,
          prev: previewDerived.critDamagePct ?? 0,
          suffix: '%',
          color: 'text-rose-300',
          iconId: 'SS05',
        },
        {
          key: 'accuracy',
          label: t('derived.accuracy'),
          cur: curAcc,
          prev: prevAcc,
          suffix: '%',
          color: 'text-sky-300',
          iconId: 'SS07',
          title: t('derived.accuracyHint', { val: prevAcc }),
          testId: 'garage-derived-accuracy',
        },
        {
          key: 'armorPiercePct',
          label: t('derived.armorPierce'),
          cur: currentDerived.armorPiercePct ?? 0,
          prev: previewDerived.armorPiercePct ?? 0,
          suffix: '%',
          color: 'text-amber-300',
          iconId: 'SS12',
        },
        {
          key: 'skillPower',
          label: t('derived.skillPower'),
          cur: currentDerived.skillPower ?? 0,
          prev: previewDerived.skillPower ?? 0,
          color: 'text-purple-300',
        },
        {
          key: 'splashPct',
          label: t('derived.splash'),
          cur: currentDerived.splashPct ?? 0,
          prev: previewDerived.splashPct ?? 0,
          suffix: '%',
          color: 'text-orange-300',
        },
      ],
    },
    {
      key: 'energySpeed',
      title: t('derived.group.energySpeed'),
      rows: [
        {
          key: 'sp',
          label: t('derived.maxSp'),
          cur: currentDerived.maxSp,
          prev: previewDerived.maxSp,
          color: 'text-amber-400',
          iconId: 'SS02',
        },
        {
          key: 'spRegenPerTurn',
          label: t('derived.spRegenPerTurn'),
          cur: currentDerived.spRegenPerTurn ?? 0,
          prev: previewDerived.spRegenPerTurn ?? 0,
          color: 'text-emerald-300',
          iconId: 'BF11',
        },
        {
          key: 'speed',
          label: t('derived.speed'),
          cur: currentDerived.speed,
          prev: previewDerived.speed,
          color: 'text-slate-100',
          iconId: 'SS03',
        },
      ],
    },
    ...(passiveGroupRows.length > 0
      ? [
          {
            key: 'passive' as const,
            title: t('derived.group.passive'),
            rows: passiveGroupRows,
          },
        ]
      : []),
  ];

  const sheetEntry = sheetStatKey ? statBreakdown[sheetStatKey] : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <AircraftHubTabs
        help={{
          open: headerInfoOpen,
          onToggle: () => setHeaderInfoOpen((v) => !v),
          btnTestId: 'garage-header-info-btn',
          ariaLabel: t('garage.title'),
          text: t('garage.subtitle'),
          textTestId: 'garage-header-info-text',
        }}
      />
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3">
      {/* ACTIVE GEAR CHARACTER SUMMARY (single compact row with inline pilot rename) */}
      <section
        data-testid="character-summary"
        className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-3.5 py-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-slate-800 bg-[#080C14] flex items-center justify-center shrink-0">
              <FighterSvg
                classId={activeGear.classId}
                side="ally"
                facing="right"
                size="sm"
                className="w-7 h-7"
              />
            </div>

            {editingName ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <label htmlFor="garage-pilot-name" className="sr-only">
                  {t('hangar.callsign')}
                </label>
                <input
                  id="garage-pilot-name"
                  type="text"
                  maxLength={18}
                  autoFocus
                  value={pilot.name}
                  onChange={(e) => setPilotName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      setEditingName(false);
                    }
                  }}
                  placeholder={t('hangar.callsignPlaceholder')}
                  className="min-h-[44px] sm:min-h-0 sm:h-8 w-36 px-2.5 rounded border border-amber-400 bg-[#080C14] text-sm sm:text-xs font-semibold text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="garage-pilot-rename-done"
                  aria-label={t('common.confirm')}
                  onClick={() => setEditingName(false)}
                  className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 min-w-0">
                <h2 className="font-display text-lg font-bold text-slate-100 leading-none truncate">
                  {activeGearDisplayName}
                </h2>
                <button
                  type="button"
                  data-testid="garage-pilot-rename-btn"
                  aria-label={t('hangar.callsign')}
                  title={t('hangar.callsign')}
                  onClick={() => setEditingName(true)}
                  className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:w-7 rounded border border-transparent hover:border-slate-700 hover:bg-slate-800/70 text-slate-400 hover:text-amber-300 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-semibold text-slate-200 shrink-0">
              <ClassIcon
                classId={activeGear.classId}
                className="w-3.5 h-3.5 shrink-0"
              />
              <span>{getClassName(lang, activeGear.classId)}</span>
            </span>

            <span className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 font-mono-nums text-xs font-bold text-amber-300 shrink-0">
              {t('common.levelShort')}
              {activeGear.level}
            </span>
          </div>

          <div className="flex-1 min-w-[170px] sm:max-w-[260px]">
            <StatBar
              label={t('garage.expToNext')}
              value={activeGear.exp}
              max={activeNextExp}
              valueText={`${activeGear.exp} / ${activeNextExp}`}
              valueClassName="text-slate-300"
              fillClassName="bg-amber-400"
              heightClassName="h-2"
              showTrail={false}
            />
          </div>

          <div className="shrink-0">
            {activeGear.unspentPoints > 0 ? (
              <span
                data-testid="summary-unspent-points"
                className="inline-block rounded border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 font-mono-nums text-xs font-semibold text-sky-300"
              >
                {t('garage.unspentPts', { count: activeGear.unspentPoints })}
              </span>
            ) : (
              <span
                data-testid="summary-unspent-points"
                className="inline-block rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-400"
              >
                {t('garage.allAllocated')}
              </span>
            )}
          </div>
        </div>
      </section>



      {/* TOTAL STATS WITH COLLAPSIBLE SOURCE BREAKDOWN */}
      <section
        data-testid="total-stats-section"
        className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2 min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-slate-100">
              {t('garage.totalStatsTitle')}
            </h2>
            {showStatDetails && (
              <span className="text-xs text-slate-400">
                {t('garage.totalStatsHint')}
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="total-stats-detail-toggle"
            aria-expanded={showStatDetails}
            onClick={() => {
              soundFx.playClick();
              setShowStatDetails((v) => !v);
            }}
            className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <span>
              {showStatDetails
                ? t('garage.detailToggleClose')
                : t('garage.detailToggleOpen')}
            </span>
            {showStatDetails ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {!showStatDetails ? (
          <div
            data-testid="total-stats-compact"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
          >
            {STAT_KEYS.map((key) => {
              const entry = statBreakdown[key];
              return (
                <div
                  key={key}
                  className="rounded border border-slate-800/90 bg-[#080C14]/90 px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-mono-nums text-[11px] font-bold text-slate-400">
                      {getStatShort(lang, key)}
                    </span>
                    <span className="ml-1.5 text-xs text-slate-300">
                      {getStatLabel(lang, key)}
                    </span>
                  </div>
                  <span
                    data-testid={`total-stat-value-${key}`}
                    className="font-mono-nums text-sm font-bold text-slate-100 shrink-0"
                  >
                    {entry.total}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {/* 5-Source Color + Label Legend (non-green, non-red) */}
            <div
              data-testid="total-stats-legend"
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pb-2 border-b border-slate-800/80 text-xs"
            >
              {STAT_SOURCES.map((src) => (
                <div key={src.key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: src.color }}
                    aria-hidden="true"
                  />
                  <span className="text-slate-200 font-medium">
                    {t(src.labelKey)}
                  </span>
                </div>
              ))}
            </div>

            {/* 6 Stat Rows */}
            <div className="space-y-2">
              {STAT_KEYS.map((key) => {
                const entry = statBreakdown[key];
                const isExpanded = !isPhone && expandedStatKey === key;
                const positiveSources = STAT_SOURCES.filter(
                  (src) => entry[src.key] > 0
                );
                const statShort = getStatShort(lang, key);
                const statLabel = getStatLabel(lang, key);
                const formula = formatBreakdownFormula(entry);

                return (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-800/90 bg-[#080C14]/90 overflow-hidden"
                  >
                    <button
                      type="button"
                      data-testid={`total-stat-row-${key}`}
                      aria-expanded={!isPhone ? isExpanded : undefined}
                      onClick={() => handleToggleBreakdownRow(key)}
                      className="w-full min-h-[44px] px-3 py-2.5 text-left hover:bg-slate-900/70 transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-mono-nums text-xs font-bold text-slate-400 w-9 shrink-0">
                            {statShort}
                          </span>
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {statLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            data-testid={`total-stat-value-${key}`}
                            className="font-mono-nums text-base font-bold text-slate-100"
                          >
                            {entry.total}
                          </span>
                          {!isPhone &&
                            (isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            ))}
                        </div>
                      </div>

                      {/* Segmented Source Bar (positive sources only; numbers inside segments) */}
                      <div
                        data-testid={`total-stat-bar-${key}`}
                        className="w-full h-5 rounded bg-slate-900/95 border border-slate-800 flex items-stretch overflow-hidden gap-px"
                      >
                        {positiveSources.map((src) => {
                          const val = entry[src.key];
                          const srcLabel = t(src.labelKey);
                          return (
                            <div
                              key={src.key}
                              data-testid={`total-stat-seg-${key}-${src.key}`}
                              aria-label={`${srcLabel}: ${val}`}
                              title={`${srcLabel}: ${val}`}
                              style={{
                                backgroundColor: src.color,
                                flexGrow: val,
                                flexBasis: '0%',
                                minWidth: '24px',
                              }}
                              className="flex items-center justify-center px-1 font-mono-nums text-[11px] font-bold text-slate-950 leading-none select-none overflow-hidden"
                            >
                              <span className="truncate">{val}</span>
                            </div>
                          );
                        })}
                      </div>
                    </button>

                    {isExpanded && (
                      <div
                        data-testid={`total-stat-detail-${key}`}
                        className="px-3 py-2.5 border-t border-slate-800/80 bg-[#0A101B] space-y-1.5 text-xs"
                      >
                        <div className="font-mono-nums text-slate-200 font-medium break-words">
                          {formula}
                        </div>
                        {entry.other < 0 && (
                          <div className="text-[11px] text-slate-400">
                            {t('garage.breakdownNegativeNote', {
                              source: t('garage.source.other'),
                              val: entry.other,
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* 2-BUTTON SWITCH: Cộng điểm (default) / Đội hình */}
      <div
        role="tablist"
        data-testid="garage-panel-switch"
        className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800/90 bg-[#0C121D]/95 p-1"
      >
        <button
          type="button"
          role="tab"
          data-testid="garage-tab-alloc"
          aria-selected={activePanel === 'alloc'}
          onClick={() => {
            soundFx.playClick();
            setActivePanel('alloc');
          }}
          className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-md border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activePanel === 'alloc'
              ? 'bg-amber-500/15 border-amber-400/75 text-amber-300'
              : 'bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
          }`}
        >
          {t('garage.tabAlloc')}
          {pendingTotal > 0 ? ` (+${pendingTotal})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          data-testid="garage-tab-formation"
          aria-selected={activePanel === 'formation'}
          onClick={() => {
            soundFx.playClick();
            setActivePanel('formation');
          }}
          className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-md border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activePanel === 'formation'
              ? 'bg-amber-500/15 border-amber-400/75 text-amber-300'
              : 'bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
          }`}
        >
          {t('garage.tabFormation')}
        </button>
      </div>

      {/* 3-ROW SQUAD FORMATION EDITOR */}
      {activePanel === 'formation' && <FormationEditor />}

      {/* ACTIVE GEAR STAT ALLOCATION PANEL */}
      {activePanel === 'alloc' && (
      <section className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-100">
              {t('garage.statsSection', {
                gear: getClassName(lang, activeGear.classId),
                level: activeGear.level,
              })}
            </h2>
            <p className="text-xs text-slate-400">
              {t('hangar.statSubtitle', {
                perLevel: BALANCE_CONFIG.statPointsPerLevel,
              })}
            </p>
          </div>

          <div className="text-right">
            <div className="text-[11px] text-slate-400">
              {t('hangar.availablePts')}
            </div>
            <div
              data-testid="allocation-remaining-points"
              className={`font-mono-nums text-2xl font-bold leading-none ${
                remainingPoints > 0 ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {remainingPoints}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* 6 Base Stat Allocation Rows */}
          <div className="xl:col-span-7 divide-y divide-slate-800/80">
            {STAT_KEYS.map((key) => {
              const gainPerPt = activeClass.perPointGain[key];
              const curVal = currentStats[key];
              const prevVal = previewStats[key];
              const delta = prevVal - curVal;
              const gearBonus = equipBonuses[key];
              const spentPts = activeGear.allocatedPoints[key];
              const pendingPts = pending[key];
              const statShort = getStatShort(lang, key);

              return (
                <div
                  key={key}
                  className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono-nums text-xs font-bold text-slate-400 w-9">
                        {statShort}
                      </span>
                      <span className="text-sm font-semibold text-slate-100">
                        {getStatLabel(lang, key)}
                      </span>
                      <span className="font-mono-nums text-xs text-sky-400">
                        {t('hangar.perPt', { gain: gainPerPt })}
                      </span>
                      {gearBonus > 0 && (
                        <span className="font-mono-nums text-xs text-amber-400">
                          {t('hangar.gearBonus', { bonus: gearBonus })}
                        </span>
                      )}
                      {spentPts > 0 && (
                        <span className="font-mono-nums text-xs text-slate-500">
                          {t('hangar.spentPt', { pts: spentPts })}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {getStatDesc(lang, key)}
                    </p>
                  </div>

                  <div className="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                    <div className="sm:w-20 text-left sm:text-right font-mono-nums">
                      <span
                        className={`text-base font-bold ${
                          delta > 0 ? 'text-emerald-400' : 'text-slate-100'
                        }`}
                      >
                        {prevVal}
                      </span>
                      {delta > 0 && (
                        <span className="ml-1 text-xs font-semibold text-emerald-400">
                          +{delta}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={pendingPts <= 0}
                        onPointerDown={(e) => handleStepPointerDown(key, -1, e)}
                        onPointerUp={() => handleStepPointerEnd(false)}
                        onPointerLeave={() => handleStepPointerEnd(true)}
                        onPointerCancel={() => handleStepPointerEnd(true)}
                        onBlur={() => handleStepPointerEnd(true)}
                        onClick={() => handleStepClick(key, -1)}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={`-${statShort}`}
                        className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-slate-200 transition-colors cursor-pointer touch-manipulation select-none"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span
                        data-testid={`pending-count-${key}`}
                        className="w-5 sm:w-6 text-center font-mono-nums text-xs font-semibold text-slate-300"
                      >
                        {pendingPts}
                      </span>
                      <button
                        type="button"
                        disabled={remainingPoints <= 0}
                        onPointerDown={(e) => handleStepPointerDown(key, 1, e)}
                        onPointerUp={() => handleStepPointerEnd(false)}
                        onPointerLeave={() => handleStepPointerEnd(true)}
                        onPointerCancel={() => handleStepPointerEnd(true)}
                        onBlur={() => handleStepPointerEnd(true)}
                        onClick={() => handleStepClick(key, 1)}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={`+${statShort}`}
                        className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-emerald-400 transition-colors cursor-pointer touch-manipulation select-none"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={remainingPoints <= 0}
                        onClick={() => handleQuickAdd(key, 5)}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={t('garage.allocationPlus5Label', {
                          stat: statShort,
                        })}
                        className="min-h-[44px] min-w-[44px] px-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center font-mono-nums text-xs font-bold text-sky-300 transition-colors cursor-pointer touch-manipulation select-none"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        disabled={remainingPoints <= 0}
                        onClick={() => handleQuickAdd(key, remainingPoints)}
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={t('garage.allocationMaxLabel', {
                          stat: statShort,
                        })}
                        className="min-h-[44px] min-w-[44px] px-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center font-mono-nums text-[11px] font-bold tracking-wide text-amber-300 transition-colors cursor-pointer touch-manipulation select-none"
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Derived Combat Telemetry Preview + Commit/Respec */}
          <div className="xl:col-span-5 space-y-3 min-w-0">
            <button
              type="button"
              data-testid="garage-derived-toggle"
              aria-expanded={derivedOpen}
              onClick={() => {
                derivedUserToggledRef.current = true;
                setDerivedOpen((v) => !v);
              }}
              className="w-full flex items-center justify-between gap-2 text-xs text-left cursor-pointer"
            >
              <span className="font-semibold text-slate-300">
                {t('hangar.derivedTitle')}
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                {pendingTotal > 0 && (
                  <span className="text-emerald-400 font-medium">
                    {t('hangar.livePreview')}
                  </span>
                )}
                {derivedOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                )}
              </span>
            </button>

            {derivedOpen && (
              <div data-testid="garage-derived-panel" className="space-y-2.5 min-w-0">
                {derivedGroups.map((group) => (
                  <div
                    key={group.key}
                    data-testid={`garage-derived-group-${group.key}`}
                    className="space-y-1 min-w-0"
                  >
                    <div className="text-[11px] font-semibold text-slate-400">
                      {group.title}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 min-w-0">
                      {group.rows.map((m) => {
                        const diff = Number((m.prev - m.cur).toFixed(2));
                        return (
                          <div
                            key={m.key}
                            data-testid={m.testId ?? `garage-derived-row-${m.key}`}
                            title={m.title}
                            className="min-w-0 flex items-center justify-between gap-1.5 rounded border border-slate-800/90 bg-[#080C14] px-2 py-1"
                          >
                            <span className="min-w-0 flex items-center gap-1">
                              <DerivedStatIcon
                                iconId={m.iconId}
                                mods={adminConfig.iconCatalogMods}
                              />
                              <span className="text-[11px] text-slate-300 truncate">
                                {m.label}
                              </span>
                            </span>
                            <span className="font-mono-nums text-xs font-bold shrink-0 text-right inline-flex items-baseline gap-1">
                              <span className={diff > 0 ? 'text-emerald-400' : m.color}>
                                {formatDerivedValue(m.prev, m.suffix)}
                              </span>
                              {diff > 0 && (
                                <span className="text-[10px] text-emerald-400">
                                  +{formatDerivedValue(diff)}
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {equipTraits.detectStealth && (
                  <div>
                    <span
                      data-testid="garage-stealth-detect-chip"
                      title={t('derived.detectStealthHint')}
                      className="inline-flex items-center gap-1 rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-[11px] font-medium text-teal-300"
                    >
                      <Radar className="w-3 h-3 shrink-0" />
                      <span>{t('derived.detectStealth')}</span>
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={spentTotal <= 0}
                onClick={handleRespec}
                title={t('hangar.respecTitle')}
                className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('hangar.respec')}</span>
              </button>

              <div className="flex items-center gap-2">
                {pendingTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearHoldTimers();
                      soundFx.playClick();
                      setPending({ ...EMPTY_STAT_BLOCK });
                    }}
                    className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-300 cursor-pointer"
                  >
                    {t('common.clear')}
                  </button>
                )}
                <button
                  type="button"
                  disabled={pendingTotal <= 0}
                  onClick={handleConfirmAllocation}
                  className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {pendingTotal > 0
                      ? t('hangar.confirmAllocCount', { count: pendingTotal })
                      : t('hangar.confirmAlloc')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Phone Stat Breakdown BottomSheet (no nested scroll box) */}
      <BottomSheet
        open={sheetStatKey !== null && sheetEntry !== null}
        onClose={() => setSheetStatKey(null)}
        bodyScrollable={false}
        title={
          sheetStatKey
            ? `${getStatShort(lang, sheetStatKey)} — ${getStatLabel(lang, sheetStatKey)}`
            : ''
        }
        subtitle={
          sheetEntry
            ? `${t('garage.breakdownTotal')}: ${sheetEntry.total}`
            : undefined
        }
      >
        {sheetStatKey && sheetEntry && (
          <div data-testid="total-stat-sheet" className="p-4 space-y-3 text-sm">
            <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 font-mono-nums text-xs text-slate-100 leading-relaxed">
              {formatBreakdownFormula(sheetEntry)}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {STAT_SOURCES.map((src) => (
                <div
                  key={src.key}
                  className="flex items-center justify-between rounded border border-slate-800/90 bg-[#080C14]/80 px-2.5 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: src.color }}
                      aria-hidden="true"
                    />
                    <span>{t(src.labelKey)}</span>
                  </span>
                  <span className="font-mono-nums font-bold text-slate-100">
                    {sheetEntry[src.key]}
                  </span>
                </div>
              ))}
            </div>

            {sheetEntry.other < 0 && (
              <p className="text-xs text-slate-400">
                {t('garage.breakdownNegativeNote', {
                  source: t('garage.source.other'),
                  val: sheetEntry.other,
                })}
              </p>
            )}
          </div>
        )}
      </BottomSheet>
      </div>
    </div>
  );
}

