import { BtnIcon } from '../BtnIcon';
import { Crosshair, Eye, Rocket, Shield, Truck } from 'lucide-react';
import { useState } from 'react';
import {
  getAutoRunView,
  sanitizeAutoMissionsConfig,
  sanitizeBaseAutoOrders,
  WORLD_MONTH_DAYS_FOR_AUTO_ORDER,
} from '../../engine/autoMissions';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  ESCORT_SUPPLY_BONUS,
  INTEL_DURATION_DAYS,
  MAX_MISSIONS_PER_BASE,
  PURSUIT_HOSTILE_SCORE_DELTA,
  SCOUT_COST_CREDITS,
  type ScoutMissionFailReason,
} from '../../engine/baseMissions';
import {
  getCommanderPickOptions,
  getCommanderPosition,
} from '../../engine/fleets';
import { getGearAllocationView } from '../../engine/fleetSupport';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  AutoOrderKind,
  BaseLifeState,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { BaseLinkChip } from '../command/BaseLinkChip';
import { EventMissionCard, type EventMissionTarget } from '../EventMissionDialog';

export interface BaseMissionsTabProps {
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

function renderMissionIcon(kind: BaseMissionKind) {
  const cls = 'w-4 h-4 text-teal-300 shrink-0';
  switch (kind) {
    case 'tuan_tra':
      return <Shield className={cls} />;
    case 'ho_tong':
      return <Truck className={cls} />;
    case 'trinh_sat':
      return <Eye className={cls} />;
    case 'truy_quet':
      return <Crosshair className={cls} />;
    case 'chong_pha_hoai':
    case 'phan_cong':
      return <Crosshair className="w-4 h-4 text-amber-300 shrink-0" />;
    case 'chan_doan_dich':
      return <Truck className="w-4 h-4 text-amber-300 shrink-0" />;
    case 'sao_huyet':
    case 'tau_me':
      return <Crosshair className="w-4 h-4 text-rose-300 shrink-0" />;
  }
}

function formatSignedNumber(n: number): string {
  if (n < 0) return `−${Math.abs(n)}`;
  if (n > 0) return `+${n}`;
  return '0';
}

function mapScoutReason(
  reason: ScoutMissionFailReason | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  switch (reason) {
    case 'money':
      return t('baseScreen.missions.insufficientFund');
    case 'switch_off':
      return t('baseScreen.missions.reasonSwitchOff');
    case 'no_mission':
    default:
      return t('baseScreen.missions.reasonNoMission');
  }
}

export function BaseMissionsTab({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseMissionsTabProps) {
  const { lang, t } = useI18n();
  const startBattle = useGameStore((s) => s.startBattle);
  const doScoutMission = useGameStore((s) => s.doScoutMission);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const setAutoOrder = useGameStore((s) => s.setAutoOrder);
  const startAutoRun = useGameStore((s) => s.startAutoRun);
  const joinAutoRun = useGameStore((s) => s.joinAutoRun);
  const recallCmdrLoan = useGameStore((s) => s.recallCmdrLoan);

  const [resultMsg, setResultMsg] = useState<ActionFeedback | null>(null);
  const [cmdrPickState, setCmdrPickState] = useState<number | null>(null);
  const [selectedMonthsByKind, setSelectedMonthsByKind] = useState<
    Partial<Record<AutoOrderKind, number | null>>
  >({});

  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  if (!baseLifeCfg.switches.missions) {
    return null;
  }

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const rawWorldDay =
    typeof pilot.worldClock?.worldDay === 'number' &&
    Number.isFinite(pilot.worldClock.worldDay)
      ? Math.max(0, pilot.worldClock.worldDay)
      : 0;

  const autoMissionsCfg = sanitizeAutoMissionsConfig(adminConfig.autoMissions);
  const autoOrders = sanitizeBaseAutoOrders(baseState.autoOrders, autoMissionsCfg);

  const resolveSelectedMonths = (kind: AutoOrderKind): number | null => {
    if (Object.prototype.hasOwnProperty.call(selectedMonthsByKind, kind)) {
      return selectedMonthsByKind[kind] ?? null;
    }
    const untilDay = autoOrders[kind].untilDay;
    if (untilDay === null) return null;
    const diffDays = Math.max(1, untilDay - Math.floor(rawWorldDay));
    const approxMonths = Math.round(diffDays / WORLD_MONTH_DAYS_FOR_AUTO_ORDER);
    if (approxMonths <= 1) return 1;
    if (approxMonths <= 3) return 3;
    return 6;
  };

  const sortedMissions = [...(life.missions ?? [])].sort(
    (a, b) => a.expiresDay - b.expiresDay
  );

  const describeMissionEffect = (mission: BaseMission): string => {
    switch (mission.kind) {
      case 'tuan_tra': {
        const size = mission.size ?? 3;
        const jump = formatSignedNumber(baseLifeCfg.security.jumps.patrolWin);
        return t('baseScreen.missions.effect.tuan_tra', { size, jump });
      }
      case 'ho_tong': {
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return t('baseScreen.missions.effect.ho_tong', {
          amount: ESCORT_SUPPLY_BONUS,
          target,
        });
      }
      case 'ho_tong_gear':
        return t('baseScreen.missions.effect.ho_tong_gear');
      case 'trinh_sat':
        return t('baseScreen.missions.effect.trinh_sat', {
          cost: SCOUT_COST_CREDITS.toLocaleString(locale),
          days: INTEL_DURATION_DAYS,
        });
      case 'truy_quet': {
        const size = mission.size ?? 4;
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return t('baseScreen.missions.effect.truy_quet', {
          size,
          target,
          scoreDrop: Math.abs(PURSUIT_HOSTILE_SCORE_DELTA),
        });
      }
      case 'chong_pha_hoai': {
        const size = mission.size ?? 4;
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return t('baseScreen.missions.effect.chong_pha_hoai', {
          size,
          target,
        });
      }
      case 'phan_cong': {
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        const force = mission.forceCount ?? 0;
        return lang === 'en'
          ? `Counter-attack ${target} (force ${force} GEAR, reward x${mission.rewardMult ?? 1.5}, -25% siege HP on win)`
          : `Phản công ${target} (lực lượng ${force} GEAR, thưởng x${mission.rewardMult ?? 1.5}, thắng giảm 25% máu công thành)`;
      }
      case 'chan_doan_dich': {
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return lang === 'en'
          ? `Intercept enemy supply convoy near ${target} (-50% enemy cargo, +30% value in CR)`
          : `Chặn đoàn tiếp tế địch gần ${target} (giảm 50% hàng địch, thu 30% giá trị bằng CR)`;
      }
      case 'sao_huyet': {
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return lang === 'en'
          ? `Pirate lair assault at ${target} (leader + remaining fleet, reward x${mission.rewardMult ?? 5})`
          : `Đánh sào huyệt cướp biển tại ${target} (thủ lĩnh + lực lượng còn lại, thưởng x${mission.rewardMult ?? 5})`;
      }
      case 'tau_me': {
        const target = mission.targetId
          ? getSectorName(lang, mission.targetId)
          : '—';
        return lang === 'en'
          ? `Mothership battle at ${target} (reward x${mission.rewardMult ?? 10} on kill)`
          : `Đánh Tàu mẹ tại ${target} (thưởng x${mission.rewardMult ?? 10} khi tiêu diệt)`;
      }
    }
  };

  const cmdrPickOptions = getCommanderPickOptions(pilot, sector.id, adminConfig);
  const effectiveCmdrPick =
    cmdrPickOptions.max <= 0
      ? 0
      : Math.max(
          0,
          Math.min(
            cmdrPickOptions.max,
            cmdrPickState === null ? cmdrPickOptions.max : cmdrPickState
          )
        );
  const commanderPositionId = getCommanderPosition(pilot, adminConfig);
  const allocationView = getGearAllocationView(pilot, adminConfig);
  const activeLoansForBase = (pilot.cmdrLoans ?? []).filter(
    (l) => l.sectorId === sector.id
  );
  const lentFleetRows = (() => {
    const byFleet = new Map<
      string,
      { fleetId: string; fleetName: string; used: number; max: number | null; hasLoan: boolean }
    >();
    for (const fRow of allocationView.fleets) {
      const usedAtBase = fRow.lentWhere
        .filter((w) => w.sectorId === sector.id)
        .reduce((sum, w) => sum + w.count, 0);
      const loans = activeLoansForBase.filter((l) => l.fleetId === fRow.fleetId);
      if (usedAtBase <= 0 && loans.length === 0) continue;
      let max: number | null = 0;
      let unlimited = false;
      for (const l of loans) {
        if (l.gearMax === null) {
          unlimited = true;
          max = null;
          break;
        }
        max = (max ?? 0) + Math.max(0, Math.floor(l.gearMax));
      }
      byFleet.set(fRow.fleetId, {
        fleetId: fRow.fleetId,
        fleetName: fRow.fleetName,
        used: usedAtBase,
        max: loans.length > 0 ? (unlimited ? null : max) : fRow.lentMax,
        hasLoan: loans.length > 0,
      });
    }
    return Array.from(byFleet.values());
  })();

  const renderSentenceWithBaseChip = (
    key: TranslationKey,
    targetSectorId: string
  ) => {
    const parts = t(key, { base: '__BASE_CHIP__' }).split('__BASE_CHIP__');
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
        {parts[0] ? <span>{parts[0]}</span> : null}
        <BaseLinkChip sectorId={targetSectorId} />
        {parts[1] ? <span>{parts[1]}</span> : null}
      </span>
    );
  };

  const handleDeployMission = (missionId: string) => {
    startBattle(sector.id, {
      kind: 'mission',
      sourceId: missionId,
      ...(cmdrPickOptions.max > 0 ? { cmdrPick: effectiveCmdrPick } : {}),
    });
    openBaseScreen(null);
  };

  const handleExecuteScout = (missionId: string) => {
    const res = doScoutMission(sector.id, missionId);
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.missions.scoutSuccess', {
          days: INTEL_DURATION_DAYS,
        }),
      });
    } else {
      setResultMsg({
        ok: false,
        text: mapScoutReason(res.reason, t),
      });
    }
  };

  const runningAutoRuns = getAutoRunView(pilot, sector.id).filter(
    (r) => r.round < r.rounds
  );

  const handleAutoDispatchMission = (mission: BaseMission) => {
    const res = startAutoRun(
      {
        kind: 'mission',
        sectorId: sector.id,
        sourceId: mission.id,
      },
      cmdrPickOptions.max > 0 ? { cmdrPick: effectiveCmdrPick } : undefined
    );
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.v2.ops.autoDispatchDone', {
          kind: t(`baseScreen.missions.kind.${mission.kind}` as TranslationKey),
        }),
      });
    } else {
      setResultMsg({
        ok: false,
        text: t('baseScreen.v2.ops.autoDispatchFail', {
          reason: t(
            `map.autoRun.reason.${res.reason ?? 'no_ready_gear'}` as TranslationKey
          ),
        }),
      });
    }
  };

  const handleRecallFleetLoan = (fleetId: string, fleetName: string) => {
    const res = recallCmdrLoan(fleetId, sector.id);
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.missions.cmdrLoanRecallDone', { fleet: fleetName }),
      });
    } else {
      setResultMsg({
        ok: false,
        text: t('baseScreen.missions.cmdrLoanRecallFail'),
      });
    }
  };

  return (
    <div data-testid="base-missions-tab" className="space-y-4 min-w-0">
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <span
          data-testid="base-missions-count"
          className="text-xs font-semibold text-slate-200 font-mono-nums"
        >
          {t('baseScreen.missions.headerCount', {
            count: sortedMissions.length,
            max: MAX_MISSIONS_PER_BASE,
          })}
        </span>
      </div>

      {/* VSS Commander fleets joining & loaned GEAR */}
      <section
        data-testid="base-missions-cmdr-panel"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 sm:p-4 space-y-2.5 min-w-0"
      >
        {commanderPositionId && (
          <p
            data-testid="base-missions-cmdr-position"
            className="text-xs text-slate-300 leading-snug break-words"
          >
            {renderSentenceWithBaseChip(
              'baseScreen.missions.cmdrPositionLine',
              commanderPositionId
            )}
          </p>
        )}

        {cmdrPickOptions.max > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-slate-100 break-words">
                {t('baseScreen.missions.cmdrJoinLabel')}
              </p>
              <p className="text-[11px] font-mono-nums text-slate-400 break-words">
                {t('baseScreen.missions.cmdrJoinHint', {
                  n: effectiveCmdrPick,
                  max: cmdrPickOptions.max,
                  posted: cmdrPickOptions.posted,
                  escort: cmdrPickOptions.escort,
                })}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="base-missions-cmdr-dec"
                aria-label={t('baseScreen.missions.cmdrJoinDec')}
                disabled={effectiveCmdrPick <= 0}
                onClick={() =>
                  setCmdrPickState(Math.max(0, effectiveCmdrPick - 1))
                }
                className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
              >
                −
              </button>
              <span
                data-testid="base-missions-cmdr-count"
                className="min-w-[36px] text-center font-mono-nums text-sm font-bold text-slate-100"
              >
                {effectiveCmdrPick}
              </span>
              <button
                type="button"
                data-testid="base-missions-cmdr-inc"
                aria-label={t('baseScreen.missions.cmdrJoinInc')}
                disabled={effectiveCmdrPick >= cmdrPickOptions.max}
                onClick={() =>
                  setCmdrPickState(
                    Math.min(cmdrPickOptions.max, effectiveCmdrPick + 1)
                  )
                }
                className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        ) : (
          <div
            data-testid="base-missions-cmdr-empty"
            className="flex flex-wrap items-center justify-between gap-2 min-w-0"
          >
            <p className="text-xs text-slate-400 break-words min-w-0">
              {renderSentenceWithBaseChip(
                'baseScreen.missions.cmdrEmptyLine',
                sector.id
              )}
            </p>
            <button data-tone="see"
              type="button"
              data-testid="base-missions-cmdr-open-tab"
              onClick={() => {
                openCommandSubTab('cmdr');
                openBaseScreen(null);
              }}
              className="min-h-[44px] px-3 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer shrink-0"
            ><BtnIcon n="see" gap />
              {t('baseScreen.missions.cmdrOpenTabBtn')}
            </button>
          </div>
        )}

        {lentFleetRows.length > 0 && (
          <div
            data-testid="base-missions-cmdr-loans"
            className="pt-2 border-t border-slate-800/80 space-y-1.5 min-w-0"
          >
            <h3 className="text-xs font-semibold text-slate-300">
              {t('baseScreen.missions.cmdrLoansHeading')}
            </h3>
            <ul className="space-y-1.5 min-w-0">
              {lentFleetRows.map((row) => {
                const maxLabel =
                  row.max === null
                    ? t('baseScreen.missions.cmdrLoanUnlimited')
                    : String(row.max);
                return (
                  <li
                    key={row.fleetId}
                    data-testid={`base-missions-cmdr-loan-${row.fleetId}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/75 px-3 py-1.5 text-xs min-w-0"
                  >
                    <span className="font-mono-nums text-slate-200 break-words min-w-0">
                      {t('baseScreen.missions.cmdrLoanRow', {
                        fleet: row.fleetName,
                        used: row.used,
                        max: maxLabel,
                      })}
                    </span>
                    <button data-tone="move"
                      type="button"
                      data-testid={`base-missions-cmdr-recall-${row.fleetId}`}
                      onClick={() =>
                        handleRecallFleetLoan(row.fleetId, row.fleetName)
                      }
                      className="min-h-[44px] px-3 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer shrink-0"
                    ><BtnIcon n="recall" gap />
                      {t('baseScreen.missions.cmdrLoanRecallBtn')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {runningAutoRuns.length > 0 && (
        <section
          data-testid="base-missions-running-auto"
          className="rounded-lg border border-amber-500/40 bg-[#0D1320] p-3 sm:p-4 space-y-2 min-w-0"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-200">
            {t('baseScreen.v2.ops.runningAutoHeading', {
              count: runningAutoRuns.length,
            })}
          </h2>
          <div className="space-y-2 min-w-0">
            {runningAutoRuns.map((run) => (
              <div
                key={run.id}
                data-testid={`base-running-autorun-row-${run.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs min-w-0"
              >
                <span className="text-slate-100 font-mono-nums break-words min-w-0">
                  {t('baseScreen.v2.ops.runningAutoLine', {
                    kind: t(`map.autoRun.kind.${run.kind}` as TranslationKey),
                    round: run.round,
                    rounds: run.rounds,
                    our: run.ourLeft,
                    ourStart: run.ourStart,
                    enemy: run.enemyLeft,
                    enemyStart: run.enemyStart,
                  })}
                </span>
                <button data-tone="attack"
                  type="button"
                  data-testid={`base-running-autorun-join-${run.id}`}
                  onClick={() => {
                    joinAutoRun(run.id);
                    openBaseScreen(null);
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Rocket className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('baseScreen.v2.ops.deployAutoRunBtn')}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {autoMissionsCfg.switchOn && (() => {
        const activeOrderKinds = (['patrol', 'pirate'] as const).filter(
          (k) => autoOrders[k].on
        );
        const activeOrderNames = activeOrderKinds.map((k) =>
          t(`baseScreen.missions.autoOrders.${k}` as TranslationKey)
        );
        const baseAutoRuns = (pilot.autoRuns ?? []).filter(
          (r) => r.sectorId === sector.id && r.round < r.rounds
        );
        return (
        <section
          data-testid="base-missions-auto-orders"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 sm:p-4 space-y-3 min-w-0"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 min-w-0">
            <h2 className="text-sm font-bold text-slate-100">
              {t('baseScreen.missions.autoOrders.title')}
            </h2>
            <p
              data-testid="base-missions-auto-strip"
              className="text-xs text-slate-200 font-medium break-words"
            >
              {activeOrderNames.length > 0
                ? t('baseScreen.missions.autoOrders.activeStrip', {
                    list: activeOrderNames.join(', '),
                  })
                : t('baseScreen.missions.autoOrders.noneActiveStrip')}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
            {(['patrol', 'pirate'] as const).map((kind) => {
              const entry = autoOrders[kind];
              const selectedMonths = resolveSelectedMonths(kind);
              const remainingDays =
                entry.untilDay !== null
                  ? Math.max(0, Math.ceil(entry.untilDay - rawWorldDay))
                  : 0;
              const isTimed = entry.untilDay !== null && remainingDays > 0;
              const runningCount = baseAutoRuns.filter(
                (r) => r.kind === kind
              ).length;
              const lastRunDay =
                kind === 'patrol' ? autoOrders.lastAutoPatrolDay : undefined;
              const durationChoices: Array<{
                value: number | null;
                testSuffix: string;
                labelKey: TranslationKey;
              }> = [
                {
                  value: 1,
                  testSuffix: '1',
                  labelKey: 'baseScreen.missions.autoOrders.dur1m',
                },
                {
                  value: 3,
                  testSuffix: '3',
                  labelKey: 'baseScreen.missions.autoOrders.dur3m',
                },
                {
                  value: 6,
                  testSuffix: '6',
                  labelKey: 'baseScreen.missions.autoOrders.dur6m',
                },
                {
                  value: null,
                  testSuffix: 'forever',
                  labelKey: 'baseScreen.missions.autoOrders.durForever',
                },
              ];

              return (
                <div
                  key={kind}
                  data-testid={`auto-order-card-${kind}`}
                  className="rounded border border-slate-800 bg-slate-950/75 p-3 space-y-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-bold text-slate-100 truncate min-w-0">
                      {t(`baseScreen.missions.autoOrders.${kind}` as TranslationKey)}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={entry.on}
                      aria-label={t(`baseScreen.missions.autoOrders.${kind}` as TranslationKey)}
                      data-testid={`auto-order-switch-${kind}`}
                      onClick={() =>
                        setAutoOrder(sector.id, kind, !entry.on, selectedMonths)
                      }
                      className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 inline-flex items-center gap-2 transition-colors ${
                        entry.on
                          ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      <span
                        data-testid={`auto-order-state-${kind}`}
                        className="font-mono-nums text-[11px] font-bold"
                      >
                        {entry.on ? 'ON' : 'OFF'}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                          entry.on
                            ? 'border-sky-400 bg-sky-500'
                            : 'border-slate-600 bg-slate-800'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                            entry.on ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 min-w-0">
                    <span
                      data-testid={`auto-order-running-${kind}`}
                      className={runningCount > 0 ? 'text-amber-300 font-medium' : 'text-slate-300'}
                    >
                      {runningCount > 0
                        ? t('baseScreen.missions.autoOrders.runningCount', {
                            n: runningCount,
                          })
                        : t('baseScreen.missions.autoOrders.standby')}
                    </span>
                    <span
                      data-testid={`auto-order-lastrun-${kind}`}
                      className="text-slate-400 font-mono-nums"
                    >
                      {typeof lastRunDay === 'number'
                        ? t('baseScreen.missions.autoOrders.lastRunDay', {
                            day: lastRunDay + 1,
                          })
                        : t('baseScreen.missions.autoOrders.lastRunNever')}
                    </span>
                    <span data-testid={`auto-order-setby-${kind}`}>
                      {t('baseScreen.missions.autoOrders.setByLabel', {
                        who: t(
                          `baseScreen.missions.autoOrders.setBy.${entry.setBy}` as TranslationKey
                        ),
                      })}
                    </span>
                    {isTimed && (
                      <span
                        data-testid={`auto-order-remaining-${kind}`}
                        className="font-mono-nums text-slate-200"
                      >
                        {t('baseScreen.missions.autoOrders.remainingDays', {
                          n: remainingDays,
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 min-w-0">
                    {durationChoices.map((choice) => {
                      const active = selectedMonths === choice.value;
                      return (
                        <button
                          key={choice.testSuffix}
                          type="button"
                          aria-pressed={active}
                          data-testid={`auto-order-dur-${kind}-${choice.testSuffix}`}
                          onClick={() => {
                            setSelectedMonthsByKind((prev) => ({
                              ...prev,
                              [kind]: choice.value,
                            }));
                            setAutoOrder(
                              sector.id,
                              kind,
                              entry.on,
                              choice.value
                            );
                          }}
                          className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded border text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'border-slate-300 bg-slate-800 text-slate-100'
                              : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          {t(choice.labelKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        );
      })()}

      {resultMsg && (
        <div
          data-testid="base-missions-result"
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            resultMsg.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {resultMsg.text}
        </div>
      )}

      {sortedMissions.length === 0 ? (
        <p
          data-testid="base-missions-empty"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 text-xs text-slate-400 leading-relaxed"
        >
          {t('baseScreen.missions.empty')}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
          {sortedMissions.map((mission) => {
            const isScout = mission.kind === 'trinh_sat';
            const hasFund = (life.fund ?? 0) >= SCOUT_COST_CREDITS;
            const remainingDays = Math.max(0, mission.expiresDay - rawWorldDay);
            const expiryDuration = formatWorldDuration(remainingDays, lang);

            // EVENT2-D: Render shared EventMissionCard for fleet events, convoy ambush/intercept, and counter-attack
            const eventTarget: EventMissionTarget | null =
              (mission.kind === 'sao_huyet' || mission.kind === 'tau_me') &&
              mission.fleetEventId
                ? {
                    kind: 'fleetEvent',
                    eventId: mission.fleetEventId,
                    baseSectorId: sector.id,
                  }
                : (mission.kind === 'chan_doan_dich' ||
                    (mission.kind === 'ho_tong' && Boolean(mission.convoyId))) &&
                  mission.convoyId
                ? {
                    kind: 'convoy',
                    convoyId: mission.convoyId,
                    baseSectorId: sector.id,
                    missionId: mission.id,
                  }
                : mission.kind === 'phan_cong'
                ? {
                    kind: 'counterAttack',
                    baseSectorId: mission.targetId ?? sector.id,
                    missionId: mission.id,
                  }
                : null;

            if (eventTarget) {
              return (
                <div
                  key={mission.id}
                  data-testid={`base-mission-card-${mission.id}`}
                  className="min-w-0"
                >
                  <EventMissionCard
                    target={eventTarget}
                    boardBaseId={sector.id}
                    boardMission={mission}
                    compact
                  />
                </div>
              );
            }

            return (
              <div
                key={mission.id}
                data-testid={`base-mission-card-${mission.id}`}
                className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 sm:p-4 flex flex-col justify-between gap-3 min-w-0"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderMissionIcon(mission.kind)}
                    <h3 className="text-sm font-bold text-slate-100 truncate">
                      {mission.kind === 'chong_pha_hoai'
                        ? t('baseScreen.missions.chongPhaHoaiTitle', {
                            sub: (() => {
                              const linkedOp = (
                                pilot.storyteller?.ops ?? []
                              ).find((o) => o.missionId === mission.id);
                              return linkedOp?.subKind
                                ? t(
                                    `worldOp.sub.${linkedOp.subKind}` as TranslationKey
                                  )
                                : t('worldOp.kind.pha_hoai');
                            })(),
                          })
                        : t(
                            `baseScreen.missions.kind.${mission.kind}` as TranslationKey
                          )}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-300 leading-snug break-words">
                    {describeMissionEffect(mission)}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-nums min-w-0">
                    <span className="text-amber-300 font-semibold">
                      {t('baseScreen.missions.reward', {
                        credits: mission.rewardCredits.toLocaleString(locale),
                        wp: mission.rewardWp.toLocaleString(locale),
                      })}
                    </span>
                    <span
                      data-testid={
                        mission.kind === 'chong_pha_hoai'
                          ? `base-mission-deadline-${mission.id}`
                          : undefined
                      }
                      className={
                        mission.kind === 'chong_pha_hoai'
                          ? 'text-rose-300 font-semibold'
                          : 'text-slate-400'
                      }
                    >
                      {mission.kind === 'chong_pha_hoai'
                        ? t('baseScreen.missions.chongPhaHoaiDeadline', {
                            days: Math.ceil(remainingDays),
                          })
                        : t('baseScreen.missions.expires', {
                            duration: expiryDuration,
                          })}
                    </span>
                  </div>
                </div>

                <div className="pt-1 flex flex-col gap-1.5 min-w-0">
                  {isScout ? (
                    <>
                      <button
                        type="button"
                        data-testid={`base-mission-action-${mission.id}`}
                        disabled={!hasFund}
                        onClick={() => handleExecuteScout(mission.id)}
                        className="min-h-[44px] px-3.5 rounded-lg border border-teal-500/50 bg-teal-500/20 hover:bg-teal-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-teal-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto self-start"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('baseScreen.missions.executeBtn')}</span>
                      </button>
                      {!hasFund && (
                        <p
                          data-testid={`base-mission-reason-${mission.id}`}
                          className="text-[11px] text-rose-300"
                        >
                          {t('baseScreen.missions.insufficientFund')}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <button data-tone="attack"
                        type="button"
                        data-testid={`base-mission-action-${mission.id}`}
                        onClick={() => handleDeployMission(mission.id)}
                        className="min-h-[44px] px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Rocket className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('baseScreen.missions.deployBtn')}</span>
                      </button>
                      {autoMissionsCfg.switchOn && (
                        <button data-tone="auto"
                          type="button"
                          data-testid={`base-mission-auto-${mission.id}`}
                          onClick={() => handleAutoDispatchMission(mission)}
                          className="min-h-[44px] px-3 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        ><BtnIcon n="auto" />
                          <span>{t('baseScreen.v2.ops.autoDispatchBtn')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lịch sử nhiệm vụ (N) */}
      {(() => {
        const autoRunHistory = Array.isArray(baseState.autoRunHistory)
          ? baseState.autoRunHistory
          : [];
        return (
          <section
            data-testid="base-missions-history"
            className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 sm:p-4 space-y-2.5 min-w-0"
          >
            <h2
              data-testid="base-missions-history-heading"
              className="text-sm font-bold text-slate-100"
            >
              {t('baseScreen.missions.history.title', {
                count: autoRunHistory.length,
              })}
            </h2>
            {autoRunHistory.length === 0 ? (
              <p
                data-testid="base-missions-history-empty"
                className="text-xs text-slate-400"
              >
                {t('baseScreen.missions.history.empty')}
              </p>
            ) : (
              <ul
                data-testid="base-missions-history-list"
                className="space-y-1.5 min-w-0"
              >
                {autoRunHistory.map((item, idx) => {
                  const kindLabel = item.missionKind
                    ? t(
                        `baseScreen.missions.kind.${item.missionKind}` as TranslationKey
                      )
                    : t(`map.autoRun.kind.${item.kind}` as TranslationKey);
                  const resultLabel = t(
                    item.won
                      ? 'baseScreen.missions.history.won'
                      : 'baseScreen.missions.history.lost'
                  );
                  return (
                    <li
                      key={`${item.day}-${item.kind}-${idx}`}
                      data-testid={`base-missions-history-row-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-slate-950/75 px-2.5 py-1.5 text-xs min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="font-mono-nums text-slate-400">
                          {t('baseScreen.missions.history.dayLabel', {
                            day: item.day + 1,
                          })}
                        </span>
                        <span className="font-semibold text-slate-100">
                          {kindLabel}
                        </span>
                        <span
                          className={`font-semibold ${
                            item.won ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {resultLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-nums text-[11px] shrink-0">
                        <span className="text-slate-300">
                          {t('baseScreen.missions.history.shipsLost', {
                            n: item.shipsLost,
                          })}
                        </span>
                        <span className="text-amber-300 font-semibold">
                          {t('baseScreen.missions.history.baseCr', {
                            cr: item.baseCr.toLocaleString(locale),
                          })}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })()}
    </div>
  );
}
