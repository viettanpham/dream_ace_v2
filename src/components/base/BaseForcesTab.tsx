import { BtnIcon } from '../BtnIcon';
import { useEffect, useState } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
import {
  type BaseEconomyActionResult,
  type BaseEconomyPayer,
  getBaseFreePeople,
  getBaseGarrisonCap,
  getBaseSupportCap,
  getEffectiveRecruitCost,
  getEffectiveSupplyBundleCost,
  getEffectiveSupportHireCost,
} from '../../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import {
  FORCE_COMMIT_ROWS,
  getEffectiveForceCommitFillOrder,
  getEffectiveForceCommitFillPct,
  getEffectiveForceCommitManagerAuto,
  sanitizeForceCommitConfig,
} from '../../engine/forceCommit';
import {
  allocateSparesAcrossGroups,
  formatGroupReadinessText,
  getGroupReadiness,
} from '../../engine/gearRecovery';
import { getSupportRecruitCostPct } from '../../engine/nationBuffs';
import { getClassName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  BaseRuntimeState,
  ForceCommitRowId,
  MechClassId,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';
import { formatWorldDuration } from '../../utils/worldClockView';
import { FighterSvg } from '../FighterSvg';

export interface BaseForcesTabProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}

interface ActionFeedback {
  ok: boolean;
  text: string;
}

function getAlliedClassPool(sector: SectorDefinition): MechClassId[] {
  const ships = sector.alliedGarrison.filter(
    (spec) => !spec.isBoss && !spec.isStructure
  );
  if (ships.length > 0) {
    return ships.map((spec) => spec.classId);
  }
  if (sector.alliedGarrison.length > 0) {
    return sector.alliedGarrison.map((spec) => spec.classId);
  }
  return ['striker'];
}

function mapFailureReason(
  reason: BaseEconomyActionResult['reason'],
  opts: {
    crewNeeded: number;
    supplyFull?: boolean;
    t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  }
): string {
  switch (reason) {
    case 'switch_off':
      return opts.t('baseScreen.forces.reasonSwitchOff');
    case 'cap_reached':
      return opts.supplyFull
        ? opts.t('baseScreen.forces.reasonSupplyFull')
        : opts.t('baseScreen.forces.reasonCapReached');
    case 'no_crew':
      return opts.t('baseScreen.forces.reasonNoCrew', {
        need: opts.crewNeeded,
      });
    case 'not_enough_money':
      return opts.t('baseScreen.forces.reasonNoMoney');
    default:
      return reason ?? opts.t('baseScreen.forces.reasonSwitchOff');
  }
}

interface RosterSlotListProps {
  testIdPrefix: string;
  groupState: BaseLifeGarrisonState;
  cap: number;
  classPool: readonly MechClassId[];
  gearLevel: number;
  currentWorldDay: number;
}

const MAX_ROSTER_ROWS = 50;

function RosterSlotList({
  testIdPrefix,
  groupState,
  cap,
  classPool,
  gearLevel,
  currentWorldDay,
}: RosterSlotListProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const readyCount = Math.max(0, Math.floor(groupState.ready));
  const damagedList = groupState.damagedUntil ?? [];
  const occupiedCount = readyCount + damagedList.length;
  const totalSlots = Math.max(cap, occupiedCount);
  const emptyCount = Math.max(0, totalSlots - occupiedCount);

  const visibleCount = Math.min(totalSlots, MAX_ROSTER_ROWS);
  const visibleOccupied = Math.min(occupiedCount, visibleCount);
  const visibleEmpty = Math.max(0, visibleCount - visibleOccupied);
  const hiddenGear = Math.max(0, occupiedCount - visibleOccupied);
  const hiddenEmpty = Math.max(0, emptyCount - visibleEmpty);

  const summaryParts: string[] = [];
  if (hiddenGear > 0) {
    summaryParts.push(
      t('baseScreen.forces.summaryMoreGear', {
        count: hiddenGear.toLocaleString(locale),
      })
    );
  }
  if (hiddenEmpty > 0) {
    summaryParts.push(
      t('baseScreen.forces.summaryMoreEmpty', {
        count: hiddenEmpty.toLocaleString(locale),
      })
    );
  }

  return (
    <div className="space-y-1.5 min-w-0">
      <ul data-testid={`${testIdPrefix}-list`} className="space-y-1.5 min-w-0">
        {Array.from({ length: visibleCount }, (_, idx) => {
        if (idx < occupiedCount) {
          const classId = classPool[idx % classPool.length];
          const isReady = idx < readyCount;
          let statusText: string;
          let statusClass: string;

          if (isReady) {
            statusText = t('baseScreen.forces.statusReady');
            statusClass = 'text-emerald-300';
          } else {
            const damagedIdx = idx - readyCount;
            const untilDay = damagedList[damagedIdx] ?? currentWorldDay;
            const restDay = groupState.restUntil?.[damagedIdx] ?? untilDay;
            const gearRepairRemaining = Math.max(0, untilDay - currentWorldDay);
            const restRemaining = Math.max(0, restDay - currentWorldDay);
            if (gearRepairRemaining <= 0 && restRemaining > 0) {
              const duration = formatWorldDuration(restRemaining, lang);
              statusText = t('baseScreen.forces.statusPilotResting', {
                duration,
              });
              statusClass = 'text-sky-300';
            } else {
              const duration = formatWorldDuration(gearRepairRemaining, lang);
              statusText = t('baseScreen.forces.statusRepairing', { duration });
              statusClass = 'text-amber-300';
            }
          }

          return (
            <li
              key={idx}
              data-testid={`${testIdPrefix}-slot-${idx}`}
              className="flex items-center justify-between gap-2 rounded border border-slate-800/90 bg-[#090E18] px-2.5 py-2 text-xs min-w-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FighterSvg
                  classId={classId}
                  side="ally"
                  size="sm"
                  className="w-7 h-5 shrink-0"
                />
                <span className="font-semibold text-slate-100 truncate">
                  {getClassName(lang, classId)}
                </span>
                <span className="font-mono-nums text-sky-300 shrink-0">
                  {t('baseScreen.forces.slotLevel', { level: gearLevel })}
                </span>
              </div>
              <span className={`font-medium text-right shrink-0 ${statusClass}`}>
                {statusText}
              </span>
            </li>
          );
        }

        return (
          <li
            key={idx}
            data-testid={`${testIdPrefix}-slot-${idx}`}
            className="flex items-center justify-between gap-2 rounded border border-slate-800/50 bg-[#080C15] px-2.5 py-2 text-xs text-slate-500 min-w-0"
          >
            <span>{t('baseScreen.forces.slotNumber', { index: idx + 1 })}</span>
            <span>{t('baseScreen.forces.statusEmpty')}</span>
          </li>
        );
      })}
      </ul>
      {summaryParts.length > 0 && (
        <p
          data-testid={`${testIdPrefix}-summary`}
          className="text-xs text-slate-400 font-mono-nums break-words"
        >
          {t('baseScreen.forces.summaryPrefix', {
            details: summaryParts.join(' · '),
          })}
        </p>
      )}
    </div>
  );
}

export function BaseForcesTab({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseForcesTabProps) {
  const { lang, t } = useI18n();
  const showAdditionalInfo = useShowAdditionalInfo();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const recruitGarrison = useGameStore((s) => s.recruitGarrison);
  const hireSupport = useGameStore((s) => s.hireSupport);
  const buyBaseSupply = useGameStore((s) => s.buyBaseSupply);
  const setBaseAutoRefill = useGameStore((s) => s.setBaseAutoRefill);
  const setBaseManagerAuto = useGameStore((s) => s.setBaseManagerAuto);
  const setBaseFillOrder = useGameStore((s) => s.setBaseFillOrder);
  const setBaseFillPct = useGameStore((s) => s.setBaseFillPct);

  const [recruitResult, setRecruitResult] = useState<ActionFeedback | null>(null);
  const [supportResult, setSupportResult] = useState<ActionFeedback | null>(null);
  const [supplyResult, setSupplyResult] = useState<ActionFeedback | null>(null);

  useEffect(() => {
    setRecruitResult(null);
    setSupportResult(null);
    setSupplyResult(null);
  }, [sector.id]);

  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const classPool = getAlliedClassPool(sector);
  const completedBuildings = life.buildings
    .filter((b) => b.level > 0)
    .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));

  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: completedBuildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    baseLifeCfg
  );

  const activeGearLevel = pilot.gears[pilot.activeGearId]?.level ?? 1;
  const gearLevel = Math.max(1, activeGearLevel - 2 + mods.effectiveTier);
  const currentWorldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const spareAlloc = allocateSparesAcrossGroups(sector, life, currentWorldDay, {
    baseLifeCfg,
    baseTypesCfg: adminConfig.baseTypes,
    gearRecoveryCfg: adminConfig.gearRecovery,
  });
  const garrisonStatus = getGroupReadiness(life.garrison, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.garrison,
  });
  const supportStatus = getGroupReadiness(life.support, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.orbital,
  });
  const localStatus = getGroupReadiness(life.localSquad, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.local,
  });
  const patrolStatus = getGroupReadiness(life.patrolSquad, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.patrol,
  });
  const totalBaseReadinessText = formatGroupReadinessText(
    {
      ready:
        garrisonStatus.ready +
        supportStatus.ready +
        localStatus.ready +
        patrolStatus.ready,
      total:
        garrisonStatus.total +
        supportStatus.total +
        localStatus.total +
        patrolStatus.total,
      repairing:
        garrisonStatus.repairing +
        supportStatus.repairing +
        localStatus.repairing +
        patrolStatus.repairing,
      resting:
        garrisonStatus.resting +
        supportStatus.resting +
        localStatus.resting +
        patrolStatus.resting,
      spareFlying:
        garrisonStatus.spareFlying +
        supportStatus.spareFlying +
        localStatus.spareFlying +
        patrolStatus.spareFlying,
    },
    lang
  );
  const garrisonReadinessText = formatGroupReadinessText(garrisonStatus, lang);
  const supportReadinessText = formatGroupReadinessText(supportStatus, lang);

  const fcCfg = sanitizeForceCommitConfig(adminConfig.forceCommit);
  const effectiveManagerAuto = getEffectiveForceCommitManagerAuto(
    pilot,
    sector.id,
    fcCfg
  );
  const effectiveFillOrder = getEffectiveForceCommitFillOrder(
    pilot,
    sector.id,
    fcCfg
  );
  const hasFillPctOverride = FORCE_COMMIT_ROWS.some((id) => {
    const v = baseState.forceCommit?.fillPct?.[id];
    return typeof v === 'number' && v !== 100;
  });
  const hasManagerAutoOverride = Boolean(
    (baseState.forceCommit?.managerAuto &&
      Object.keys(baseState.forceCommit.managerAuto).length > 0) ||
      hasFillPctOverride
  );
  const hasFillOrderOverride = Boolean(
    (Array.isArray(baseState.forceCommit?.fillOrder) &&
      baseState.forceCommit.fillOrder.length > 0) ||
      hasFillPctOverride
  );
  const moveFillOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= effectiveFillOrder.length) return;
    const nextOrder: ForceCommitRowId[] = [...effectiveFillOrder];
    const tmp = nextOrder[index];
    nextOrder[index] = nextOrder[target];
    nextOrder[target] = tmp;
    setBaseFillOrder(sector.id, nextOrder);
  };

  const crewNeeded = Math.max(0, Math.round(baseLifeCfg.population.crewPerGear));
  const freePeople = getBaseFreePeople(life, sector.baseType, baseLifeCfg);
  const hasCrew = freePeople >= crewNeeded;
  const forcesSwitchOn =
    baseLifeCfg.switches.economy && baseLifeCfg.switches.garrison;
  const economySwitchOn = baseLifeCfg.switches.economy;

  // Section 1: Garrison
  const garrisonCap = getBaseGarrisonCap(life, sector.baseType, baseLifeCfg);
  const garrisonOccupied =
    Math.max(0, Math.floor(life.garrison.ready)) +
    life.garrison.damagedUntil.length;
  const supportRecruitPct = getSupportRecruitCostPct(
    pilot,
    'allied',
    adminConfig.nationBuffs
  );
  const recruitCost = getEffectiveRecruitCost(
    life,
    sector.baseType,
    baseLifeCfg,
    supportRecruitPct,
    adminConfig.nationBuffs
  );

  const recruitSharedReason = !forcesSwitchOn
    ? t('baseScreen.forces.reasonSwitchOff')
    : garrisonOccupied >= garrisonCap
      ? t('baseScreen.forces.reasonCapReached')
      : !hasCrew
        ? t('baseScreen.forces.reasonNoCrew', { need: crewNeeded })
        : null;

  const recruitBaseDisabled = Boolean(
    recruitSharedReason || life.fund < recruitCost
  );
  const recruitCmdDisabled = Boolean(
    recruitSharedReason || pilot.credits < recruitCost
  );
  const recruitDisabledReason =
    recruitSharedReason ??
    (life.fund < recruitCost && pilot.credits < recruitCost
      ? t('baseScreen.forces.reasonNoMoney')
      : life.fund < recruitCost
        ? t('baseScreen.forces.reasonNoMoneyBase')
        : pilot.credits < recruitCost
          ? t('baseScreen.forces.reasonNoMoneyCmd')
          : null);

  const hasAutoRefillOverride = typeof life.autoRefill === 'boolean';
  const effectiveAutoRefill = hasAutoRefillOverride
    ? (life.autoRefill as boolean)
    : baseLifeCfg.garrison.autoRefill;

  // Section 2: Support force (requires finished doanh_trai >= 1)
  const hasFinishedBarracks = life.buildings.some(
    (b) => b.id === 'doanh_trai' && b.level >= 1
  );
  const supportCap = getBaseSupportCap(life, sector.baseType, baseLifeCfg);
  const supportOccupied =
    Math.max(0, Math.floor(life.support.ready)) +
    life.support.damagedUntil.length;
  const supportCost = getEffectiveSupportHireCost(
    life,
    sector.baseType,
    baseLifeCfg,
    supportRecruitPct,
    adminConfig.nationBuffs
  );

  const supportSharedReason = !forcesSwitchOn
    ? t('baseScreen.forces.reasonSwitchOff')
    : supportOccupied >= supportCap
      ? t('baseScreen.forces.reasonCapReached')
      : !hasCrew
        ? t('baseScreen.forces.reasonNoCrew', { need: crewNeeded })
        : null;

  const supportBaseDisabled = Boolean(
    supportSharedReason || life.fund < supportCost
  );
  const supportCmdDisabled = Boolean(
    supportSharedReason || pilot.credits < supportCost
  );
  const supportDisabledReason =
    supportSharedReason ??
    (life.fund < supportCost && pilot.credits < supportCost
      ? t('baseScreen.forces.reasonNoMoney')
      : life.fund < supportCost
        ? t('baseScreen.forces.reasonNoMoneyBase')
        : pilot.credits < supportCost
          ? t('baseScreen.forces.reasonNoMoneyCmd')
          : null);

  // Section 3: Supply
  const safeSupply = Math.max(0, Math.min(100, Math.round(life.supply)));
  const supplyCost = getEffectiveSupplyBundleCost(
    life,
    sector.baseType,
    baseLifeCfg,
    adminConfig.nationBuffs
  );
  const supplySharedReason = !economySwitchOn
    ? t('baseScreen.forces.reasonSwitchOff')
    : life.supply >= 100
      ? t('baseScreen.forces.reasonSupplyFull')
      : null;

  const supplyBaseDisabled = Boolean(
    supplySharedReason || life.fund < supplyCost
  );
  const supplyCmdDisabled = Boolean(
    supplySharedReason || pilot.credits < supplyCost
  );
  const supplyDisabledReason =
    supplySharedReason ??
    (life.fund < supplyCost && pilot.credits < supplyCost
      ? t('baseScreen.forces.reasonNoMoney')
      : life.fund < supplyCost
        ? t('baseScreen.forces.reasonNoMoneyBase')
        : pilot.credits < supplyCost
          ? t('baseScreen.forces.reasonNoMoneyCmd')
          : null);

  const handleRecruit = (payer: BaseEconomyPayer) => {
    const res = recruitGarrison(sector.id, payer);
    setRecruitResult({
      ok: res.ok,
      text: res.ok
        ? t('baseScreen.forces.resultRecruitOk')
        : mapFailureReason(res.reason, { crewNeeded, t }),
    });
  };

  const handleHireSupport = (payer: BaseEconomyPayer) => {
    const res = hireSupport(sector.id, payer);
    setSupportResult({
      ok: res.ok,
      text: res.ok
        ? t('baseScreen.forces.resultSupportOk')
        : mapFailureReason(res.reason, { crewNeeded, t }),
    });
  };

  const handleBuySupply = (payer: BaseEconomyPayer) => {
    const res = buyBaseSupply(sector.id, payer, 1);
    setSupplyResult({
      ok: res.ok,
      text: res.ok
        ? t('baseScreen.forces.resultSupplyOk')
        : mapFailureReason(res.reason, { crewNeeded, supplyFull: true, t }),
    });
  };

  return (
    <div
      data-testid="base-forces-tab"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start min-w-0"
    >
      <p
        data-testid="base-forces-wallet-line"
        className="lg:col-span-2 text-xs text-amber-200 font-mono-nums"
      >
        {t('baseScreen.forces.commanderWalletLine', {
          amount: pilot.credits.toLocaleString(locale),
        })}
      </p>

      {/* Garrison section */}
      <section
        data-testid="forces-garrison-section"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h2
            data-testid="forces-garrison-heading"
            className="text-sm font-bold text-slate-100"
          >
            {t('baseScreen.forces.garrisonHeading', {
              count: garrisonOccupied.toLocaleString(locale),
              cap: garrisonCap.toLocaleString(locale),
            })}
          </h2>

          <button
            type="button"
            role="switch"
            aria-checked={effectiveAutoRefill}
            data-testid="forces-auto-refill-toggle"
            onClick={() => setBaseAutoRefill(sector.id, !effectiveAutoRefill)}
            className={`min-h-[36px] px-2.5 py-1 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              effectiveAutoRefill
                ? 'border-teal-500/60 bg-teal-500/15 text-teal-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          ><BtnIcon n="auto" />
            <span>{t('baseScreen.forces.autoRefillLabel')}:</span>
            <span className="font-semibold">
              {t(
                effectiveAutoRefill
                  ? 'baseScreen.forces.autoRefillOn'
                  : 'baseScreen.forces.autoRefillOff'
              )}
            </span>
            {(hasAutoRefillOverride || showAdditionalInfo) && (
              <span className="text-[11px] text-slate-400">
                (
                {t(
                  hasAutoRefillOverride
                    ? 'baseScreen.forces.autoRefillOverride'
                    : 'baseScreen.forces.autoRefillDefault'
                )}
                )
              </span>
            )}
          </button>
        </div>

        <p
          data-testid="forces-garrison-readiness"
          className="text-xs text-slate-300"
        >
          {garrisonReadinessText}
        </p>

        <RosterSlotList
          testIdPrefix="forces-garrison"
          groupState={life.garrison}
          cap={garrisonCap}
          classPool={classPool}
          gearLevel={gearLevel}
          currentWorldDay={currentWorldDay}
        />

        <div className="pt-2 border-t border-slate-800/80 space-y-2 min-w-0">
          <div className="flex flex-wrap gap-2 min-w-0">
            <button data-tone="buy"
              type="button"
              data-testid="forces-recruit-base-btn"
              disabled={recruitBaseDisabled}
              onClick={() => handleRecruit('base')}
              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
            ><BtnIcon n="buy" gap />
              {t('baseScreen.forces.recruitBaseBtn', {
                cost: recruitCost.toLocaleString(locale),
              })}
            </button>
            <button data-tone="buy"
              type="button"
              data-testid="forces-recruit-cmd-btn"
              disabled={recruitCmdDisabled}
              onClick={() => handleRecruit('commander')}
              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-sky-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
            ><BtnIcon n="buy" gap />
              {t('baseScreen.forces.buyCommanderBtn', {
                cost: recruitCost.toLocaleString(locale),
              })}
            </button>
          </div>
          <WalletPayBox
            balance={pilot.credits}
            cost={recruitCost}
            hideBalanceLine
            testId="forces-recruit-wallet-pay"
          />

          {recruitDisabledReason && (
            <p
              data-testid="forces-recruit-disabled-reason"
              className="text-xs text-slate-400"
            >
              {recruitDisabledReason}
            </p>
          )}
          {recruitResult && (
            <p
              data-testid="forces-recruit-result"
              className={`text-xs font-medium ${
                recruitResult.ok ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {recruitResult.text}
            </p>
          )}
        </div>
      </section>

      {/* Right column: Support force (if doanh_trai finished >= 1) + Supply */}
      <div className="space-y-4 min-w-0">
        {hasFinishedBarracks && (
          <section
            data-testid="forces-support-section"
            className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3 min-w-0"
          >
            <h2
              data-testid="forces-support-heading"
              className="text-sm font-bold text-slate-100"
            >
              {t('baseScreen.forces.supportHeading', {
                count: supportOccupied.toLocaleString(locale),
                cap: supportCap.toLocaleString(locale),
              })}
            </h2>

            <p
              data-testid="forces-support-readiness"
              className="text-xs text-slate-300"
            >
              {supportReadinessText}
            </p>

            <RosterSlotList
              testIdPrefix="forces-support"
              groupState={life.support}
              cap={supportCap}
              classPool={classPool}
              gearLevel={gearLevel}
              currentWorldDay={currentWorldDay}
            />

            <div className="pt-2 border-t border-slate-800/80 space-y-2 min-w-0">
              <div className="flex flex-wrap gap-2 min-w-0">
                <button data-tone="buy"
                  type="button"
                  data-testid="forces-support-base-btn"
                  disabled={supportBaseDisabled}
                  onClick={() => handleHireSupport('base')}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                ><BtnIcon n="buy" gap />
                  {t('baseScreen.forces.hireBaseBtn', {
                    cost: supportCost.toLocaleString(locale),
                  })}
                </button>
                <button data-tone="buy"
                  type="button"
                  data-testid="forces-support-cmd-btn"
                  disabled={supportCmdDisabled}
                  onClick={() => handleHireSupport('commander')}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-sky-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                ><BtnIcon n="buy" gap />
                  {t('baseScreen.forces.buyCommanderBtn', {
                    cost: supportCost.toLocaleString(locale),
                  })}
                </button>
              </div>
              <WalletPayBox
                balance={pilot.credits}
                cost={supportCost}
                hideBalanceLine
                testId="forces-support-wallet-pay"
              />

              {supportDisabledReason && (
                <p
                  data-testid="forces-support-disabled-reason"
                  className="text-xs text-slate-400"
                >
                  {supportDisabledReason}
                </p>
              )}
              {supportResult && (
                <p
                  data-testid="forces-support-result"
                  className={`text-xs font-medium ${
                    supportResult.ok ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {supportResult.text}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Supply section */}
        <section
          data-testid="forces-supply-section"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3 min-w-0"
        >
          <div className="space-y-1.5 min-w-0">
            <h2
              data-testid="forces-supply-heading"
              className="text-sm font-bold text-slate-100"
            >
              {t('baseScreen.forces.supplyHeading', { supply: safeSupply })}
            </h2>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid="forces-supply-bar"
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${safeSupply}%` }}
              />
            </div>
          </div>

          <div className="pt-1 space-y-2 min-w-0">
            <div className="flex flex-wrap gap-2 min-w-0">
              <button data-tone="buy"
                type="button"
                data-testid="forces-supply-base-btn"
                disabled={supplyBaseDisabled}
                onClick={() => handleBuySupply('base')}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              ><BtnIcon n="buy" gap />
                {t('baseScreen.forces.buySupplyBaseBtn', {
                  cost: supplyCost.toLocaleString(locale),
                })}
              </button>
              <button data-tone="buy"
                type="button"
                data-testid="forces-supply-cmd-btn"
                disabled={supplyCmdDisabled}
                onClick={() => handleBuySupply('commander')}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-sky-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              ><BtnIcon n="buy" gap />
                {t('baseScreen.forces.buyCommanderBtn', {
                  cost: supplyCost.toLocaleString(locale),
                })}
              </button>
            </div>
            <WalletPayBox
              balance={pilot.credits}
              cost={supplyCost}
              hideBalanceLine
              testId="forces-supply-wallet-pay"
            />

            {supplyDisabledReason && (
              <p
                data-testid="forces-supply-disabled-reason"
                className="text-xs text-slate-400"
              >
                {supplyDisabledReason}
              </p>
            )}
            {supplyResult && (
              <p
                data-testid="forces-supply-result"
                className={`text-xs font-medium ${
                  supplyResult.ok ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {supplyResult.text}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* BR-13: Base Readiness summary + "Thế trận của căn cứ" */}
      <div className="lg:col-span-2 space-y-2 min-w-0">
        <p
          data-testid="forces-total-readiness"
          className="text-xs font-mono-nums text-slate-300 px-1 break-words"
        >
          {totalBaseReadinessText}
        </p>

        <section
          data-testid="forces-doctrine-section"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-4 min-w-0"
        >
          <h2 className="text-sm font-bold text-slate-100">
            {t('baseScreen.forces.doctrine.title')}
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
            {/* (a) Manager auto-shift controls */}
            <div className="rounded border border-slate-800 bg-slate-950/75 p-3 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span
                  data-testid="forces-doctrine-auto-source"
                  className="text-[11px] text-slate-400"
                >
                  {t(
                    hasManagerAutoOverride
                      ? 'baseScreen.forces.doctrine.sourceBase'
                      : 'baseScreen.forces.doctrine.sourceShared'
                  )}
                </span>
                <button data-tone="use"
                  type="button"
                  data-testid="forces-doctrine-use-shared-btn"
                  disabled={!hasManagerAutoOverride}
                  onClick={() => setBaseManagerAuto(sector.id, null)}
                  className="min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 text-xs font-medium cursor-pointer"
                ><BtnIcon n="equip" gap />
                  {t('baseScreen.forces.doctrine.useSharedBtn')}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-200 break-words">
                  {t('baseScreen.forces.doctrine.managerAutoSwitch')}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={effectiveManagerAuto.enabled}
                  data-testid="forces-doctrine-auto-switch"
                  onClick={() =>
                    setBaseManagerAuto(sector.id, {
                      enabled: !effectiveManagerAuto.enabled,
                    })
                  }
                  className={`min-h-[36px] px-3 py-1 rounded border text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                    effectiveManagerAuto.enabled
                      ? 'border-slate-300 bg-slate-800 text-slate-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  {t(
                    effectiveManagerAuto.enabled
                      ? 'baseScreen.missions.autoOrders.on'
                      : 'baseScreen.missions.autoOrders.off'
                  )}
                </button>
              </div>

              <div className="space-y-1 min-w-0">
                <label className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="break-words">
                    {t('baseScreen.forces.doctrine.thresholdLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    data-testid="forces-doctrine-threshold-input"
                    value={effectiveManagerAuto.besiegedAvgPct}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (!Number.isFinite(parsed)) return;
                      const clamped = Math.max(
                        0,
                        Math.min(100, Math.round(parsed))
                      );
                      setBaseManagerAuto(sector.id, {
                        besiegedAvgPct: clamped,
                      });
                    }}
                    className="w-24 min-h-[36px] px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-100 text-xs font-mono-nums text-right"
                  />
                </label>
                <p
                  data-testid="forces-doctrine-threshold-example"
                  className="text-[11px] text-slate-400 break-words"
                >
                  {t('baseScreen.forces.doctrine.thresholdExample', {
                    ex: Math.max(0, effectiveManagerAuto.besiegedAvgPct - 10),
                    pct: effectiveManagerAuto.besiegedAvgPct,
                  })}
                </p>
              </div>

              <div className="space-y-1 min-w-0">
                <label className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="break-words">
                    {t('baseScreen.forces.doctrine.shiftLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid="forces-doctrine-shift-input"
                    value={effectiveManagerAuto.shiftPoints}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (!Number.isFinite(parsed)) return;
                      const clamped = Math.max(
                        0,
                        Math.min(999_999_999, Math.round(parsed))
                      );
                      setBaseManagerAuto(sector.id, { shiftPoints: clamped });
                    }}
                    className="w-24 min-h-[36px] px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-100 text-xs font-mono-nums text-right"
                  />
                </label>
                <p
                  data-testid="forces-doctrine-shift-example"
                  className="text-[11px] text-slate-400 break-words"
                >
                  {t('baseScreen.forces.doctrine.shiftExample', {
                    pts: effectiveManagerAuto.shiftPoints,
                  })}
                </p>
              </div>
            </div>

            {/* (b) Fill order list with ▲ ▼ */}
            <div className="rounded border border-slate-800 bg-slate-950/75 p-3 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-100">
                    {t('baseScreen.forces.doctrine.fillOrderTitle')}
                  </h3>
                  <span
                    data-testid="forces-doctrine-order-source"
                    className="text-[11px] text-slate-400 block"
                  >
                    {t(
                      hasFillOrderOverride
                        ? 'baseScreen.forces.doctrine.fillOrderSourceBase'
                        : 'baseScreen.forces.doctrine.fillOrderSourceShared'
                    )}
                  </span>
                </div>
                <button data-tone="use"
                  type="button"
                  data-testid="forces-doctrine-use-shared-order-btn"
                  disabled={!hasFillOrderOverride}
                  onClick={() => setBaseFillOrder(sector.id, null)}
                  className="min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 text-xs font-medium cursor-pointer shrink-0"
                ><BtnIcon n="equip" gap />
                  {t('baseScreen.forces.doctrine.useSharedOrderBtn')}
                </button>
              </div>

              <ol
                data-testid="forces-doctrine-fill-order-list"
                className="space-y-1.5 min-w-0"
              >
                {effectiveFillOrder.map((rowId, idx) => {
                  const rowLabel = t(`forceCommit.group.${rowId}` as TranslationKey);
                  const rowPct = getEffectiveForceCommitFillPct(
                    pilot,
                    sector.id,
                    rowId
                  );
                  const exampleTake = Math.floor((20 * rowPct) / 100);
                  return (
                    <li
                      key={rowId}
                      data-testid={`forces-fill-order-row-${rowId}`}
                      className="rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs space-y-1 min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-medium text-slate-200 truncate">
                          <span className="font-mono-nums text-slate-400 mr-1.5">
                            {idx + 1}.
                          </span>
                          {rowLabel}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            data-testid={`forces-fill-order-up-${rowId}`}
                            aria-label={t('baseScreen.forces.doctrine.moveUpAria', {
                              group: rowLabel,
                            })}
                            disabled={idx === 0}
                            onClick={() => moveFillOrder(idx, -1)}
                            className="min-w-[32px] min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed text-slate-200 text-xs cursor-pointer"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            data-testid={`forces-fill-order-down-${rowId}`}
                            aria-label={t('baseScreen.forces.doctrine.moveDownAria', {
                              group: rowLabel,
                            })}
                            disabled={idx === effectiveFillOrder.length - 1}
                            onClick={() => moveFillOrder(idx, 1)}
                            className="min-w-[32px] min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed text-slate-200 text-xs cursor-pointer"
                          >
                            ▼
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 pl-4">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                          <span>{t('baseScreen.forces.doctrine.fillPctLabel')}</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            data-testid={`forces-fill-pct-input-${rowId}`}
                            aria-label={t('baseScreen.forces.doctrine.fillPctAria', {
                              group: rowLabel,
                            })}
                            value={rowPct}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              if (!Number.isFinite(parsed)) return;
                              const clamped = Math.max(
                                0,
                                Math.min(100, Math.round(parsed))
                              );
                              setBaseFillPct(sector.id, rowId, clamped);
                            }}
                            className="w-16 min-h-[28px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 text-slate-100 text-[11px] font-mono-nums text-right"
                          />
                          <span>%</span>
                        </label>
                        <span
                          data-testid={`forces-fill-pct-example-${rowId}`}
                          className="text-[11px] text-slate-400 font-mono-nums"
                        >
                          {t('baseScreen.forces.doctrine.fillPctExample', {
                            take: exampleTake,
                          })}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
