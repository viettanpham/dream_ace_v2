import { useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Gauge,
  Heart,
  Radar,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Wand2,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { COMBAT_FORMULAS } from '../../data/balance';
import { useI18n } from '../../i18n';
import type { DerivedStats, StatBlock } from '../../types/game';
import type {
  GearStatBreakdownInput,
  GearStatDetailKey,
} from '../../utils/gearStatBreakdown';
import { GearStatDetailSheet } from './GearStatDetailSheet';

export const GEAR_STATS_EXPANDED_KEY = 'dreamAce.gearStatsExpanded.v1';

function readExpandedPref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GEAR_STATS_EXPANDED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeExpandedPref(expanded: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GEAR_STATS_EXPANDED_KEY,
      expanded ? 'true' : 'false'
    );
  } catch {
    // Ignore storage errors
  }
}

interface GearStatsBoxProps {
  stats: StatBlock;
  derived: DerivedStats;
  detectStealth: boolean;
  breakdownInput?: Omit<GearStatBreakdownInput, 'stats' | 'derived' | 'detectStealth'> | null;
}

interface StatItemDef {
  key: GearStatDetailKey;
  label: string;
  value: string;
  colorClass: string;
  icon: ReactNode;
  title?: string;
  testId?: string;
}

/**
 * Single collapsible stats box shared by desktop and phone on the GEAR screen.
 * Collapsed: 6 core stats on one wrapping line.
 * Expanded: all 13 stats (4 columns desktop, 2 columns phone) with lucide icons.
 * Every stat is tappable (>= 44 px on phone) and opens a bottom-docked detail sheet.
 */
export function GearStatsBox({
  stats,
  derived,
  detectStealth,
  breakdownInput = null,
}: GearStatsBoxProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState<boolean>(() => readExpandedPref());
  const [selectedKey, setSelectedKey] = useState<GearStatDetailKey | null>(null);

  const toggle = () => {
    setExpanded((prev) => {
      const next = !prev;
      writeExpandedPref(next);
      return next;
    });
  };

  const accuracyVal = derived.accuracyPct ?? 0;
  const critDamageTotalPct = Math.round(
    COMBAT_FORMULAS.critDamageMultiplier * 100 + (derived.critDamagePct ?? 0)
  );
  const splashPctVal = derived.splashPct ?? 0;

  const summaryItems: StatItemDef[] = [
    {
      key: 'hp',
      label: t('gear.ui.stat.hp'),
      value: String(derived.maxHp),
      colorClass: 'text-emerald-300',
      icon: <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'shield',
      label: t('gear.ui.stat.shield'),
      value: String(derived.maxShield),
      colorClass: 'text-sky-300',
      icon: <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'sp',
      label: t('gear.ui.stat.sp'),
      value: String(derived.maxSp),
      colorClass: 'text-amber-300',
      icon: <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'atk',
      label: t('gear.ui.stat.atk'),
      value: String(stats.attack),
      colorClass: 'text-slate-100',
      icon: <Swords className="w-3.5 h-3.5 text-orange-300 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'def',
      label: t('gear.ui.stat.def'),
      value: String(stats.defense),
      colorClass: 'text-slate-100',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'speed',
      label: t('gear.ui.stat.speed'),
      value: String(derived.speed),
      colorClass: 'text-amber-200',
      icon: <Gauge className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />,
    },
  ];

  const allItems: StatItemDef[] = [
    ...summaryItems,
    {
      key: 'dodge',
      label: t('gear.ui.stat.dodge'),
      value: `${derived.dodgeChance}%`,
      colorClass: 'text-slate-100',
      icon: <Wind className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'accuracy',
      label: t('gear.ui.stat.accuracy'),
      value: `${accuracyVal}%`,
      colorClass: accuracyVal > 0 ? 'text-teal-300' : 'text-slate-200',
      icon: <Crosshair className="w-3.5 h-3.5 text-teal-400 shrink-0" aria-hidden="true" />,
      title: t('derived.accuracyHint', { val: accuracyVal }),
      testId: 'gear-derived-accuracy',
    },
    {
      key: 'critChance',
      label: t('gear.ui.stat.critChance'),
      value: `${derived.critChance}%`,
      colorClass: 'text-amber-200',
      icon: <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'critDamage',
      label: t('gear.ui.stat.critDamage'),
      value: `${critDamageTotalPct}%`,
      colorClass: 'text-rose-300',
      icon: <Sparkles className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />,
      testId: 'gear-derived-crit-damage',
    },
    {
      key: 'skillPower',
      label: t('gear.ui.stat.skillPower'),
      value: String(derived.skillPower),
      colorClass: 'text-violet-300',
      icon: <Wand2 className="w-3.5 h-3.5 text-violet-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'splash',
      label: t('gear.ui.stat.splash'),
      value: `${splashPctVal}%`,
      colorClass: 'text-orange-200',
      icon: <Waves className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'detectStealth',
      label: t('gear.ui.stat.detectStealth'),
      value: detectStealth ? t('gear.ui.detectOn') : '0',
      colorClass: detectStealth ? 'text-teal-300' : 'text-slate-300',
      icon: <Radar className="w-3.5 h-3.5 text-teal-400 shrink-0" aria-hidden="true" />,
      title: t('derived.detectStealthHint'),
      testId: 'gear-stealth-detect-chip',
    },
  ];

  const selectedItem = selectedKey
    ? allItems.find((item) => item.key === selectedKey) ?? null
    : null;

  const fullBreakdownInput: GearStatBreakdownInput | null = breakdownInput
    ? { ...breakdownInput, stats, derived, detectStealth }
    : null;

  return (
    <>
      <section
        data-testid="gear-stats-bar"
        data-expanded={expanded ? 'true' : 'false'}
        className="w-full min-w-0 rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-3 py-2"
      >
        <div
          className={
            expanded
              ? 'flex items-center justify-between gap-2'
              : 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 sm:flex sm:flex-nowrap sm:items-center sm:justify-between sm:gap-2'
          }
        >
          <h2
            className={`${
              expanded
                ? 'text-base sm:text-lg'
                : 'col-start-1 row-start-1 sm:order-1 text-sm sm:text-base whitespace-nowrap'
            } font-display font-bold tracking-wide text-slate-100 shrink-0`}
          >
            {t('gear.statsHeading')}
          </h2>
          <button
            type="button"
            data-testid="gear-stats-toggle"
            aria-expanded={expanded}
            aria-label={`${t('gear.statsHeading')} — ${
              expanded ? t('gear.ui.collapse') : t('gear.ui.expand')
            }`}
            onClick={toggle}
            className={`${
              expanded
                ? 'min-h-[44px] sm:min-h-[36px]'
                : 'col-start-2 row-start-1 sm:order-3 min-h-[36px] sm:min-h-[28px]'
            } px-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-slate-100 shrink-0 cursor-pointer whitespace-nowrap`}
          >
            <span>{expanded ? t('gear.ui.collapse') : t('gear.ui.expand')}</span>
            {expanded ? (
              <ChevronUp className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {!expanded && (
            <div
              data-testid="gear-stats-summary"
              className="col-span-2 row-start-2 sm:order-2 sm:flex-1 sm:min-w-0 grid grid-cols-3 gap-x-1 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-1.5 sm:gap-y-0.5 text-[11px] sm:text-xs font-mono-nums"
            >
              {summaryItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`gear-stat-btn-${item.key}`}
                  onClick={() => setSelectedKey(item.key)}
                  className="min-h-[36px] sm:min-h-[26px] px-1 rounded inline-flex items-center justify-between sm:justify-start gap-1 whitespace-nowrap min-w-0 hover:bg-slate-800/70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-sky-400 transition-colors cursor-pointer"
                >
                  <span className="font-sans text-[10px] sm:text-[11px] font-medium text-slate-400 truncate">
                    {item.label}
                  </span>
                  <span className={`font-bold shrink-0 ${item.colorClass}`}>
                    {item.value}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {expanded && (
          <div
            data-testid="gear-stats-grid"
            className="pt-2.5 mt-1 border-t border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-2 min-w-0"
          >
            {allItems.map((item) => (
              <button
                key={item.key}
                type="button"
                data-testid={item.testId ?? `gear-stat-btn-${item.key}`}
                data-stat-key={item.key}
                title={item.title}
                onClick={() => setSelectedKey(item.key)}
                className="w-full min-w-0 min-h-[44px] rounded-md border border-slate-800/85 bg-[#080C14]/95 hover:border-slate-600 hover:bg-[#0E1624] focus-visible:outline focus-visible:outline-1 focus-visible:outline-sky-400 px-2.5 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 text-xs text-slate-300">
                  {item.icon}
                  <span className="leading-tight break-words">{item.label}</span>
                </span>
                <span
                  className={`font-mono-nums text-xs sm:text-sm font-bold shrink-0 ${item.colorClass}`}
                >
                  {item.value}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <GearStatDetailSheet
        open={Boolean(selectedItem)}
        statKey={selectedItem?.key ?? null}
        label={selectedItem?.label ?? ''}
        valueText={selectedItem?.value ?? ''}
        icon={selectedItem?.icon ?? null}
        breakdownInput={fullBreakdownInput}
        onClose={() => setSelectedKey(null)}
      />
    </>
  );
}
