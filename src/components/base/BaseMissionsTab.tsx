import { Crosshair, Eye, Rocket, Shield, Truck } from 'lucide-react';
import { useState } from 'react';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  ESCORT_SUPPLY_BONUS,
  INTEL_DURATION_DAYS,
  MAX_MISSIONS_PER_BASE,
  PURSUIT_HOSTILE_SCORE_DELTA,
  SCOUT_COST_CREDITS,
  type ScoutMissionFailReason,
} from '../../engine/baseMissions';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';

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
  life,
  pilot,
  adminConfig,
}: BaseMissionsTabProps) {
  const { lang, t } = useI18n();
  const startBattle = useGameStore((s) => s.startBattle);
  const doScoutMission = useGameStore((s) => s.doScoutMission);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);

  const [resultMsg, setResultMsg] = useState<ActionFeedback | null>(null);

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
    }
  };

  const handleDeployMission = (missionId: string) => {
    startBattle(sector.id, {
      kind: 'mission',
      sourceId: missionId,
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
                      {t(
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
                    <span className="text-slate-400">
                      {t('baseScreen.missions.expires', {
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
                    <button
                      type="button"
                      data-testid={`base-mission-action-${mission.id}`}
                      onClick={() => handleDeployMission(mission.id)}
                      className="min-h-[44px] px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto self-start"
                    >
                      <Rocket className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('baseScreen.missions.deployBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
