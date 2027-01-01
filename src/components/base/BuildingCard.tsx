import { BtnIcon } from '../BtnIcon';
import {
  AlertTriangle,
  Anchor,
  Building2,
  Home,
  Maximize2,
  Package,
  Shield,
} from 'lucide-react';
import {
  getBuildingBac,
  getBuildingDisplayName,
  getBuildingLevelEffectRows,
} from '../../data/baseBuildings';
import type { CanBuildResult } from '../../engine/baseBuildingsEngine';
import type { BuildingJobAllocation } from '../../engine/baseJobs';
import { formatMkLabel } from '../../engine/baseTypes';
import type { TranslationKey } from '../../i18n/en';
import type {
  BaseCombatSkillsConfig,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseType,
} from '../../types/game';
import { getBuildingCombatSkillViews } from '../../utils/baseCombatSkillsView';
import { formatWorldDuration } from '../../utils/worldClockView';

export function toRomanBac(bac: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(bac) ? bac : 1));
  const map: Record<number, string> = {
    1: 'I',
    2: 'II',
    3: 'III',
    4: 'IV',
    5: 'V',
    6: 'VI',
    7: 'VII',
    8: 'VIII',
    9: 'IX',
    10: 'X',
  };
  return map[safe] ?? String(safe);
}

export function renderBuildingIcon(id: string) {
  const cls = 'w-4 h-4 text-teal-300 shrink-0';
  switch (id) {
    case 'khu_dan_cu':
      return <Home className={cls} aria-hidden="true" />;
    case 'ben_tau':
      return <Anchor className={cls} aria-hidden="true" />;
    case 'kho_tiep_te':
      return <Package className={cls} aria-hidden="true" />;
    case 'mo_rong':
      return <Maximize2 className={cls} aria-hidden="true" />;
    case 'doanh_trai':
      return <Shield className={cls} aria-hidden="true" />;
    default:
      return <Building2 className={cls} aria-hidden="true" />;
  }
}

function formatNum(val: number, locale: string): string {
  const rounded = Math.round(val * 100) / 100;
  return rounded.toLocaleString(locale);
}

function formatSignedNum(val: number, locale: string): string {
  const absStr = formatNum(Math.abs(val), locale);
  if (val > 0) return `+${absStr}`;
  if (val < 0) return `-${absStr}`;
  return '0';
}

function formatEffectLabel(
  key: string,
  val: number,
  t: (k: TranslationKey, params?: Record<string, string | number>) => string,
  locale: string
): string {
  if (key === 'repairDaysMinus') {
    return t('baseScreen.buildings.eff.repairDays', {
      val: formatSignedNum(-Math.abs(val), locale),
    });
  }
  const i18nKey = `baseScreen.buildings.eff.${key}` as TranslationKey;
  const formatted = t(i18nKey, { val: formatSignedNum(val, locale) });
  if (formatted !== i18nKey) return formatted;
  return `${key} ${formatSignedNum(val, locale)}`;
}

function formatEffectValueTransition(
  key: string,
  nowVal: number | null,
  nextVal: number | null,
  t: (k: TranslationKey, params?: Record<string, string | number>) => string,
  locale: string
): string {
  if (nowVal !== null && nextVal !== null) {
    if (nowVal === nextVal) {
      return formatEffectLabel(key, nowVal, t, locale);
    }
    const labelSample = formatEffectLabel(key, nowVal, t, locale);
    const nowToken = formatSignedNum(nowVal, locale);
    const nextToken = formatSignedNum(nextVal, locale);
    if (labelSample.includes(nowToken)) {
      return labelSample.replace(
        nowToken,
        t('baseScreen.buildings.effectTransition', {
          now: nowToken,
          next: nextToken,
        })
      );
    }
    return t('baseScreen.buildings.effectTransition', {
      now: formatEffectLabel(key, nowVal, t, locale),
      next: formatEffectLabel(key, nextVal, t, locale),
    });
  }
  if (nowVal !== null) {
    return formatEffectLabel(key, nowVal, t, locale);
  }
  if (nextVal !== null) {
    return t('baseScreen.buildings.effectTransition', {
      now: '0',
      next: formatEffectLabel(key, nextVal, t, locale),
    });
  }
  return '—';
}

export interface BuildingCardProps {
  buildingId: string;
  def: BaseLifeBuildingDef | undefined;
  inst: BaseLifeBuildingState | undefined;
  check: CanBuildResult;
  jobAlloc: BuildingJobAllocation | undefined;
  fallbackStaffAllocated?: number;
  fallbackStaffNeeded?: number;
  rawWorldDay: number;
  estimatedTotalDays: number;
  isAllied: boolean;
  isPinned: boolean;
  readOnly?: boolean;
  commanderWp?: number;
  baseType?: BaseType | null;
  baseCombatSkillsCfg?: Partial<BaseCombatSkillsConfig> | null;
  lang: 'vi' | 'en';
  locale: string;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  reasonText: string | null;
  onAction: (buildingId: string) => void;
  onCancel: (buildingId: string) => void;
  onPin: (buildingId: string | null) => void;
}

export function BuildingCard({
  buildingId,
  def,
  inst,
  check,
  jobAlloc,
  fallbackStaffAllocated = 0,
  fallbackStaffNeeded = 0,
  rawWorldDay,
  estimatedTotalDays,
  isAllied,
  isPinned,
  readOnly = false,
  commanderWp = 0,
  baseType,
  baseCombatSkillsCfg,
  lang,
  locale,
  t,
  reasonText,
  onAction,
  onCancel,
  onPin,
}: BuildingCardProps) {
  const level = inst?.level ?? 0;
  const maxLevel = def?.maxLevel ?? Math.max(1, level);
  const bac = getBuildingBac(Math.max(1, level));
  const bacRoman = toRomanBac(bac);
  const displayName = def
    ? lang === 'en'
      ? def.nameEn
      : getBuildingDisplayName(def, Math.max(1, level))
    : buildingId;

  const isInProgress =
    inst !== undefined && inst.doneDay !== null && inst.doneDay !== undefined;
  const isMaxLevel = level >= maxLevel || check.reason === 'max_level';

  const jobsFilled = jobAlloc ? jobAlloc.filled : fallbackStaffAllocated;
  const jobsTotal = jobAlloc ? jobAlloc.jobs : fallbackStaffNeeded;
  const isUnderstaffed = Boolean(
    jobAlloc &&
      (jobAlloc.stopped ||
        (jobAlloc.jobs > 0 && jobAlloc.filled < jobAlloc.minStaff))
  );

  const nowRows =
    def && level > 0 ? getBuildingLevelEffectRows(def, level) : [];
  const nextRows =
    def && !isMaxLevel ? getBuildingLevelEffectRows(def, level + 1) : [];
  const nowMap = new Map(nowRows.map((r) => [r.key, r.value]));
  const nextMap = new Map(nextRows.map((r) => [r.key, r.value]));
  const effectKeys = Array.from(new Set([...nowMap.keys(), ...nextMap.keys()]));
  const effectLines =
    effectKeys.length > 0
      ? effectKeys.map((key) =>
          formatEffectValueTransition(
            key,
            nowMap.has(key) ? (nowMap.get(key) ?? null) : null,
            nextMap.has(key) ? (nextMap.get(key) ?? null) : null,
            t,
            locale
          )
        )
      : buildingId === 'mo_rong'
        ? [t('baseScreen.buildings.desc.mo_rong')]
        : [];

  const combatSkillViews = getBuildingCombatSkillViews(
    buildingId,
    level,
    baseType,
    baseCombatSkillsCfg,
    lang
  );
  const renderCombatSkillsBlock = () => {
    if (combatSkillViews.length === 0) return null;
    return (
      <ul
        data-testid={`building-combat-skills-${buildingId}`}
        className="space-y-0.5 text-xs min-w-0 pt-1 border-t border-slate-800/70"
      >
        {combatSkillViews.map((sk) => (
          <li
            key={sk.id}
            data-testid={`building-combat-skill-${buildingId}-${sk.id.slice(1)}`}
            className={`break-words ${
              sk.unlocked ? 'text-cyan-200' : 'text-slate-400'
            }`}
          >
            {sk.unlocked
              ? t('baseScreen.buildings.combatSkillLine', {
                  name: sk.name,
                  effect: sk.effectText,
                })
              : t('baseScreen.buildings.combatSkillLocked', {
                  name: sk.name,
                  bac: toRomanBac(sk.unlockTier),
                })}
          </li>
        ))}
      </ul>
    );
  };

  const costParts: string[] = [];
  if (!isMaxLevel) {
    if (check.cost > 0) costParts.push(`CR ${check.cost.toLocaleString(locale)}`);
    if (check.nmCost > 0) costParts.push(`NM ${check.nmCost.toLocaleString(locale)}`);
    if (check.wpCost > 0) costParts.push(`WP ${check.wpCost.toLocaleString(locale)}`);
  }

  const canOfferCommanderWp =
    isAllied &&
    !readOnly &&
    !isInProgress &&
    !isMaxLevel &&
    check.reason === 'not_enough_wp' &&
    typeof check.wpShortfall === 'number' &&
    check.wpShortfall > 0 &&
    commanderWp >= check.wpShortfall;

  const isCommanderWpTooLow =
    isAllied &&
    !readOnly &&
    !isInProgress &&
    !isMaxLevel &&
    check.reason === 'not_enough_wp' &&
    typeof check.wpShortfall === 'number' &&
    check.wpShortfall > 0 &&
    commanderWp < check.wpShortfall;

  const effectiveReason = isCommanderWpTooLow
    ? t('baseScreen.buildings.reasonWpCommanderNotEnough', {
        wp: check.wpShortfall!.toLocaleString(locale),
        balance: Math.max(0, Math.floor(commanderWp)).toLocaleString(locale),
      })
    : check.reason === 'mk_too_low' && check.requiredMk !== undefined
      ? t('baseScreen.buildings.reasonMkTooLow', {
          mk: formatMkLabel(check.requiredMk),
        })
      : reasonText;

  if (isInProgress) {
    const doneDay = inst.doneDay as number;
    const remainingDays = Math.max(0, doneDay - rawWorldDay);
    const remainingWholeDays = Math.max(0, Math.ceil(remainingDays));
    const totalDays = Math.max(
      0.01,
      typeof inst.buildDays === 'number' &&
        Number.isFinite(inst.buildDays) &&
        inst.buildDays > 0
        ? inst.buildDays
        : estimatedTotalDays
    );
    const progressPct = Math.max(
      0,
      Math.min(100, Math.round(((totalDays - remainingDays) / totalDays) * 100))
    );
    const durationText = formatWorldDuration(remainingDays, lang);

    return (
      <div
        data-testid={`building-card-${buildingId}`}
        className="rounded-lg border border-amber-500/40 bg-[#0D1320] p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0"
      >
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {renderBuildingIcon(buildingId)}
              <h3 className="text-sm font-bold text-slate-100 break-words">
                {displayName}
              </h3>
            </div>
            <span
              data-testid={`building-bac-badge-${buildingId}`}
              className="text-xs font-mono-nums text-amber-200 font-semibold shrink-0"
            >
              {t('baseScreen.buildings.levelBacBadge', {
                level,
                max: maxLevel,
                bac: bacRoman,
              })}
            </span>
          </div>

          <div className="space-y-1 min-w-0">
            <p
              data-testid={`building-progress-text-${buildingId}`}
              className="text-xs text-amber-300 font-medium break-words"
            >
              {t('baseScreen.buildings.inProgressText', {
                duration: durationText,
              })}
            </p>
            <p
              data-testid={`building-upgrade-reason-${buildingId}`}
              className="text-xs text-slate-300 break-words"
            >
              {t('baseScreen.buildings.lockedRunningDays', {
                days: remainingWholeDays.toLocaleString(locale),
              })}
            </p>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid={`building-progress-bar-${buildingId}`}
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {effectLines.length > 0 && (
            <ul
              data-testid={`building-effects-${buildingId}`}
              className="space-y-0.5 text-xs text-slate-300 min-w-0"
            >
              {effectLines.map((line, i) => (
                <li key={i} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
          )}
          {renderCombatSkillsBlock()}
        </div>

        {!readOnly && (
          <button data-tone="stop"
            type="button"
            data-testid={`building-cancel-btn-${buildingId}`}
            onClick={() => onCancel(buildingId)}
            className="min-h-[44px] w-full px-3 rounded-lg border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="remove" gap />
            {t('baseScreen.buildings.cancelBtn')}
          </button>
        )}
      </div>
    );
  }

  const actionLabel = isMaxLevel
    ? t('baseScreen.buildings.maxLevelBtn')
    : level <= 0
      ? t('baseScreen.buildings.actionBuild')
      : check.isBacStep
        ? t('baseScreen.buildings.actionUpgradeBac')
        : t('baseScreen.buildings.actionUpgrade');

  const isButtonEnabled = !readOnly && !isMaxLevel && (check.ok || canOfferCommanderWp);

  return (
    <div
      data-testid={`building-card-${buildingId}`}
      className={`rounded-lg border p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0 ${
        check.isBacStep && !isMaxLevel
          ? 'border-amber-500/50 bg-[#0D1320]'
          : 'border-slate-800 bg-[#0D1320]'
      }`}
    >
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {renderBuildingIcon(buildingId)}
            <h3 className="text-sm font-bold text-slate-100 break-words">
              {displayName}
            </h3>
            {inst?.prebuilt && (
              <span
                data-testid={`building-prebuilt-tag-${buildingId}`}
                className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 shrink-0"
              >
                {t('baseScreen.buildings.prebuiltTag')}
              </span>
            )}
          </div>
          <span
            data-testid={`building-bac-badge-${buildingId}`}
            className="text-xs font-mono-nums text-teal-300 font-semibold shrink-0"
          >
            {t('baseScreen.buildings.levelBacBadge', {
              level,
              max: maxLevel,
              bac: bacRoman,
            })}
          </span>
        </div>

        {(level > 0 || jobsTotal > 0) && (
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              data-testid={`building-jobs-${buildingId}`}
              className="text-xs font-mono-nums text-slate-300"
            >
              {t('baseScreen.buildings.jobsLine', {
                filled: jobsFilled.toLocaleString(locale),
                total: jobsTotal.toLocaleString(locale),
              })}
            </span>
            {isUnderstaffed && (
              <span
                data-testid={`building-understaffed-${buildingId}`}
                className="inline-flex items-center gap-1 rounded border border-rose-500/60 bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-rose-200"
              >
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('baseScreen.buildings.understaffed')}</span>
              </span>
            )}
          </div>
        )}

        {effectLines.length > 0 && (
          <ul
            data-testid={`building-effects-${buildingId}`}
            className="space-y-0.5 text-xs text-slate-200 min-w-0"
          >
            {effectLines.map((line, i) => (
              <li key={i} className="break-words">
                {line}
              </li>
            ))}
          </ul>
        )}
        {renderCombatSkillsBlock()}

        {!isMaxLevel && (costParts.length > 0 || check.days > 0) && (
          <p
            data-testid={`building-cost-${buildingId}`}
            className="text-xs font-mono-nums text-amber-200 font-medium break-words"
          >
            {[
              ...costParts,
              t('baseScreen.buildings.costDays', {
                days: check.days.toLocaleString(locale),
              }),
            ].join(' · ')}
          </p>
        )}
      </div>

      {!readOnly && (
        <div className="space-y-1.5 min-w-0">
          {isAllied && isPinned && (
            <span
              data-testid={`building-pinned-badge-${buildingId}`}
              className="inline-block rounded border border-amber-400/60 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
            >
              {t('baseScreen.buildings.pinnedBadge')}
            </span>
          )}
          <div className="flex flex-wrap gap-2 min-w-0">
            <button
              type="button"
              data-testid={`building-upgrade-btn-${buildingId}`}
              disabled={!isButtonEnabled}
              onClick={() => onAction(buildingId)}
              className={`min-h-[44px] flex-1 min-w-[120px] px-3 rounded-lg border text-xs font-semibold cursor-pointer disabled:cursor-not-allowed ${
                check.isBacStep && !isMaxLevel
                  ? 'border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-amber-100'
                  : 'border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200'
              }`}
            >
              {actionLabel}
            </button>
            {isAllied &&
              level > 0 &&
              (isPinned ? (
                <button data-tone="stop"
                  type="button"
                  data-testid={`building-unpin-btn-${buildingId}`}
                  onClick={() => onPin(null)}
                  className="min-h-[44px] px-3 rounded-lg border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer shrink-0"
                ><BtnIcon n="remove" gap />
                  {t('baseScreen.buildings.unpinBtn')}
                </button>
              ) : (
                <button data-tone="edit"
                  type="button"
                  data-testid={`building-pin-btn-${buildingId}`}
                  onClick={() => onPin(buildingId)}
                  className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
                ><BtnIcon n="edit" gap />
                  {t('baseScreen.buildings.pinBtn')}
                </button>
              ))}
          </div>
          {!check.ok && !isMaxLevel && effectiveReason && (
            <p
              data-testid={`building-upgrade-reason-${buildingId}`}
              className="text-xs text-slate-400 break-words"
            >
              {effectiveReason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
