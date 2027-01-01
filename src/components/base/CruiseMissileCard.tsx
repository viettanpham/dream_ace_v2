import { BtnIcon } from '../BtnIcon';
import { useState } from 'react';
import { Crosshair, ShieldAlert, X } from 'lucide-react';
import {
  getCruiseMissileReadyInfo,
  getCruiseTargets,
  type CruiseLaunchReason,
  type CruiseLaunchResult,
  type CruiseTargetInfo,
} from '../../engine/cruiseMissile';
import { getSectorName } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type {
  AdminConfig,
  BaseRuntimeState,
  Language,
  PilotAccount,
} from '../../types/game';
import { toRomanBac } from './BuildingCard';

export interface CruiseMissileCardProps {
  pilot: PilotAccount;
  sectorId: string;
  baseState: BaseRuntimeState;
  worldDay: number;
  adminConfig?: Partial<AdminConfig> | null;
  readOnly?: boolean;
  lang: Language;
  locale: string;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  onLaunch: (fromSectorId: string, targetSectorId: string) => CruiseLaunchResult;
}

function formatRefusalReason(
  reason: CruiseLaunchReason | undefined,
  remainingDays: number,
  nmCost: number,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  locale: string
): string {
  switch (reason) {
    case 'disabled':
      return t('baseScreen.cruise.reasonDisabled');
    case 'no_building':
      return t('baseScreen.cruise.reasonNoBuilding');
    case 'not_allied':
      return t('baseScreen.cruise.reasonNotAllied');
    case 'not_ready':
      return t('baseScreen.cruise.cooldownDays', {
        days: remainingDays.toLocaleString(locale),
      });
    case 'not_enough_nm':
      return t('baseScreen.cruise.reasonNotEnoughNm', {
        cost: nmCost.toLocaleString(locale),
      });
    case 'out_of_range':
      return t('baseScreen.cruise.reasonOutOfRange');
    default:
      return t('baseScreen.cruise.reasonUnavailable');
  }
}

export function CruiseMissileCard({
  pilot,
  sectorId,
  baseState,
  worldDay,
  adminConfig,
  readOnly = false,
  lang,
  locale,
  t,
  onLaunch,
}: CruiseMissileCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<CruiseTargetInfo | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const info = getCruiseMissileReadyInfo(
    baseState,
    worldDay,
    adminConfig?.cruiseMissile
  );

  if (!info.built) return null;

  const targets = getCruiseTargets(pilot, sectorId, adminConfig);
  const isAllied = baseState.faction === 'allied';

  let blockedReason: string | null = null;
  if (!info.switchOn) {
    blockedReason = t('baseScreen.cruise.reasonDisabled');
  } else if (!info.ready) {
    blockedReason = t('baseScreen.cruise.cooldownDays', {
      days: info.remainingDays.toLocaleString(locale),
    });
  } else if (!info.hasEnoughNm) {
    blockedReason = t('baseScreen.cruise.reasonNotEnoughNm', {
      cost: info.nmCost.toLocaleString(locale),
    });
  } else if (targets.length === 0) {
    blockedReason = t('baseScreen.cruise.reasonNoTargets', {
      hops: info.rangeHops.toLocaleString(locale),
    });
  }

  const canOpenDialog =
    !readOnly && isAllied && info.switchOn && info.ready && info.hasEnoughNm;

  const handleConfirmFire = () => {
    if (!selectedTarget) return;
    const res = onLaunch(sectorId, selectedTarget.sectorId);
    const targetName = getSectorName(lang, selectedTarget.sectorId);
    if (!res.ok) {
      setFeedback({
        ok: false,
        text: formatRefusalReason(
          res.reason,
          info.remainingDays,
          info.nmCost,
          t,
          locale
        ),
      });
    } else if (res.intercepted) {
      setFeedback({
        ok: false,
        text: t('baseScreen.cruise.resultIntercepted', {
          target: targetName,
          nm: (res.nmSpent ?? info.nmCost).toLocaleString(locale),
        }),
      });
    } else {
      setFeedback({
        ok: true,
        text: t('baseScreen.cruise.resultHit', {
          target: targetName,
          shield: (res.shieldDmg ?? 0).toLocaleString(locale),
          hp: (res.hpDmg ?? 0).toLocaleString(locale),
        }),
      });
    }
    setSelectedTarget(null);
    setDialogOpen(false);
  };

  return (
    <div
      data-testid="cruise-missile-card"
      className="rounded-lg border border-amber-500/40 bg-[#0D1320] p-3.5 sm:p-4 space-y-2.5 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-100 break-words">
            {t('baseScreen.cruise.title', {
              level: info.level,
              bac: toRomanBac(info.bac),
            })}
          </h3>
        </div>
        <span
          data-testid="cruise-missile-status"
          className={`rounded border px-2 py-0.5 text-xs font-semibold shrink-0 ${
            !info.switchOn
              ? 'border-slate-700 bg-slate-800 text-slate-300'
              : info.ready
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-500/60 bg-amber-500/15 text-amber-200'
          }`}
        >
          {!info.switchOn
            ? t('baseScreen.cruise.statusOff')
            : info.ready
              ? t('baseScreen.cruise.statusReady')
              : t('baseScreen.cruise.cooldownDays', {
                  days: info.remainingDays.toLocaleString(locale),
                })}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono-nums text-slate-300 min-w-0">
        <span data-testid="cruise-missile-cost">
          {t('baseScreen.cruise.costLine', {
            cost: info.nmCost.toLocaleString(locale),
            stock: info.nmStock.toLocaleString(locale),
          })}
        </span>
        <span data-testid="cruise-missile-range">
          {t('baseScreen.cruise.rangeLine', {
            hops: info.rangeHops.toLocaleString(locale),
          })}
        </span>
        <span data-testid="cruise-missile-dmg">
          {t('baseScreen.cruise.dmgLine', {
            pct: info.dmgPct.toLocaleString(locale),
          })}
        </span>
      </div>

      {!readOnly && isAllied && (
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button data-tone="attack"
            type="button"
            data-testid="cruise-launch-open-btn"
            disabled={!canOpenDialog}
            onClick={() => {
              setSelectedTarget(null);
              setDialogOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-lg border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-amber-100 text-xs font-bold cursor-pointer disabled:cursor-not-allowed shrink-0"
          ><BtnIcon n="attack" gap />
            {t('baseScreen.cruise.launchBtn')}
          </button>
          {blockedReason && (
            <p
              data-testid="cruise-launch-reason"
              className="text-xs text-slate-300 break-words min-w-0"
            >
              {blockedReason}
            </p>
          )}
        </div>
      )}

      {feedback && (
        <p
          data-testid="cruise-launch-feedback"
          className={`text-xs font-medium break-words ${
            feedback.ok ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {dialogOpen && (
        <div
          data-testid="cruise-target-dialog"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#0B111D] p-4 space-y-3 shadow-2xl min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <h4 className="text-sm font-bold text-slate-100 break-words">
                {t('baseScreen.cruise.selectTargetTitle')}
              </h4>
              <button
                type="button"
                data-testid="cruise-target-close-btn"
                onClick={() => {
                  setSelectedTarget(null);
                  setDialogOpen(false);
                }}
                aria-label={t('baseScreen.cruise.cancelBtn')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {targets.length === 0 ? (
              <p
                data-testid="cruise-targets-empty"
                className="text-xs text-slate-300 py-3 break-words"
              >
                {t('baseScreen.cruise.reasonNoTargets', {
                  hops: info.rangeHops.toLocaleString(locale),
                })}
              </p>
            ) : selectedTarget ? (
              <div
                data-testid="cruise-confirm-panel"
                className="space-y-3 rounded-lg border border-amber-500/50 bg-slate-900/80 p-3 min-w-0"
              >
                <p className="text-xs text-slate-100 font-semibold break-words">
                  {t('baseScreen.cruise.confirmPrompt', {
                    target: getSectorName(lang, selectedTarget.sectorId),
                    cost: info.nmCost.toLocaleString(locale),
                  })}
                </p>
                <p className="text-xs text-slate-300 font-mono-nums break-words">
                  {t('baseScreen.cruise.targetMeta', {
                    hpPct: selectedTarget.hpPct,
                    shieldPct: selectedTarget.shieldPct,
                    hops: selectedTarget.hops,
                  })}
                </p>
                {selectedTarget.interceptPct > 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-200 break-words">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {t('baseScreen.cruise.interceptWarn', {
                        pct: Math.round(selectedTarget.interceptPct),
                      })}
                    </span>
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button data-tone="attack"
                    type="button"
                    data-testid="cruise-confirm-btn"
                    onClick={handleConfirmFire}
                    className="min-h-[44px] flex-1 min-w-[120px] px-3 rounded-lg border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-bold cursor-pointer"
                  ><BtnIcon n="attack" />
                    {t('baseScreen.cruise.confirmBtn')}
                  </button>
                  <button data-tone="quiet"
                    type="button"
                    data-testid="cruise-back-btn"
                    onClick={() => setSelectedTarget(null)}
                    className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                  ><BtnIcon n="cancel" gap />
                    {t('baseScreen.cruise.cancelBtn')}
                  </button>
                </div>
              </div>
            ) : (
              <div
                data-testid="cruise-target-list"
                className="space-y-2 min-w-0"
              >
                {targets.map((tgt) => {
                  const displayName = getSectorName(lang, tgt.sectorId);
                  return (
                    <button
                      key={tgt.sectorId}
                      type="button"
                      data-testid={`cruise-target-row-${tgt.sectorId}`}
                      onClick={() => setSelectedTarget(tgt)}
                      className="min-h-[44px] w-full text-left rounded-lg border border-slate-700 bg-slate-900/80 hover:border-amber-500/60 hover:bg-slate-800/80 px-3 py-2.5 space-y-1 cursor-pointer min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-100 break-words">
                          {displayName}
                        </span>
                        <span className="text-[11px] font-mono-nums text-amber-200 shrink-0">
                          {t('baseScreen.cruise.hopsBadge', { hops: tgt.hops })}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-nums text-slate-300">
                        <span>
                          {t('baseScreen.cruise.targetHp', { pct: tgt.hpPct })}
                        </span>
                        <span>
                          {t('baseScreen.cruise.targetShield', {
                            pct: tgt.shieldPct,
                          })}
                        </span>
                        {tgt.isBesieged && (
                          <span className="text-rose-200 font-semibold">
                            {t('baseScreen.cruise.besiegedTag')}
                          </span>
                        )}
                        {tgt.interceptPct > 0 && (
                          <span className="text-amber-200">
                            {t('baseScreen.cruise.aaTag', {
                              pct: Math.round(tgt.interceptPct),
                            })}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
