import { BtnIcon } from '../BtnIcon';
import { ShieldAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getRosterById } from '../../data/characterRoster';
import { getMapNodeById } from '../../data/maps';
import { computeClashChancePct, getFrontierPairs } from '../../engine/baseClashes';
import {
  computeBaseMonthlyUpkeep,
  computeMonthlyIncomeSplit,
  getBaseGarrisonCap,
} from '../../engine/baseEconomy';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { isVisible } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem } from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { safeGetSectorDisplayName } from './BaseLinkChip';
import { useCommandReadOnly } from './CommandReadOnlyContext';

export interface BaseSituationDialogProps {
  item: NationInboxItem;
  sectorId: string;
  onClose: () => void;
}

export type InboxDecisionButtonKind =
  | 'council'
  | 'approve'
  | 'commander'
  | 'reject';

export function dispatchInboxDecision(
  resolveInboxItem: ReturnType<typeof useGameStore.getState>['resolveInboxItem'],
  item: NationInboxItem,
  btn: InboxDecisionButtonKind
) {
  if (btn === 'council') {
    return resolveInboxItem(
      item.id,
      item.councilPick,
      item.councilPick === 'reject' ? undefined : 'nation'
    );
  }
  if (btn === 'approve') {
    return resolveInboxItem(item.id, 'approve', 'nation');
  }
  if (btn === 'commander') {
    return resolveInboxItem(item.id, 'commander_wallet', 'commander');
  }
  return resolveInboxItem(item.id, 'reject');
}

export function BaseSituationDialog({
  item,
  sectorId,
  onClose,
}: BaseSituationDialogProps) {
  const { lang, t } = useI18n();
  const { inBattle } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);

  const [reason, setReason] = useState<string | null>(null);
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);

  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );

  const node = useMemo(() => getMapNodeById(sectorId), [sectorId]);
  const baseName = safeGetSectorDisplayName(lang, sectorId);
  const baseState = pilot.baseStates?.[sectorId];
  const life = baseState?.life;
  const visible = isVisible(pilot, sectorId);

  const economyMetrics = useMemo(() => {
    if (!life || !node) return null;
    const baseFund = Math.max(0, Math.round(life.fund));
    const incomeSplit = computeMonthlyIncomeSplit(
      pilot.baseStates ?? {},
      lifeCfg,
      [node]
    );
    const monthlyIncome = Math.max(
      0,
      Math.round(incomeSplit.perBaseFundCredit[sectorId] ?? 0)
    );
    const monthlyUpkeep = computeBaseMonthlyUpkeep(life, lifeCfg);
    const garrisonCap = getBaseGarrisonCap(life, node.baseType, lifeCfg);
    const garrisonReady = Math.max(0, Math.round(life.garrison.ready));
    const supplyPct = Math.round(life.supply);
    const deficit =
      item.amount !== undefined
        ? Math.max(0, Math.round(item.amount))
        : null;
    return {
      baseFund,
      monthlyIncome,
      monthlyUpkeep,
      garrisonReady,
      garrisonCap,
      supplyPct,
      deficit,
    };
  }, [life, node, pilot.baseStates, lifeCfg, sectorId, item.amount]);

  const securityInfo = useMemo(() => {
    if (!life) return null;
    const score = Math.round(life.score);
    const { band } = getSecurityBand(score, lifeCfg);
    const label = lang === 'en' ? band.labelEn : band.labelVi;
    return { score, colorHex: band.colorHex, label };
  }, [life, lifeCfg, lang]);

  const frontierPairs = useMemo(() => {
    return getFrontierPairs(pilot, lifeCfg)
      .filter((pair) => pair.alliedId === sectorId)
      .map((pair) => ({
        hostileId: pair.hostileId,
        hostileName: safeGetSectorDisplayName(lang, pair.hostileId),
        tension: Math.round(pair.tension),
        chancePct: Math.round(computeClashChancePct(pair.tension, lifeCfg)),
      }));
  }, [pilot, lifeCfg, sectorId, lang]);

  const managerDisplay = useMemo(() => {
    if (!nationCfg.switches.managers) {
      return t('command.bases.deputy');
    }
    const ids = getBaseManagers(pilot, sectorId);
    if (ids.length === 0) {
      return t('command.bases.deputy');
    }
    return ids.map((id) => getRosterById(id)?.name ?? id).join(', ');
  }, [nationCfg.switches.managers, pilot, sectorId, t]);

  const raidInfo = useMemo(() => {
    if (!baseState?.underAttack) return null;
    const otherName = baseState.attackFromSectorId
      ? safeGetSectorDisplayName(lang, baseState.attackFromSectorId)
      : '—';
    const remainingDays =
      baseState.raidDeadlineDay !== undefined
        ? Math.max(0, baseState.raidDeadlineDay - rawWorldDay)
        : null;
    return { otherName, remainingDays };
  }, [baseState, lang, rawWorldDay]);

  const handleDecision = (btn: InboxDecisionButtonKind) => {
    const res = dispatchInboxDecision(resolveInboxItem, item, btn);
    if (res.ok) {
      setReason(null);
      onClose();
    } else if (res.reason) {
      const key = `command.inbox.reason.${res.reason}` as TranslationKey;
      setReason(t(key));
    }
  };

  const handleViewOnMap = () => {
    if (!visible) return;
    setActiveTab('map');
    selectSector(sectorId);
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 ${inBattle ? 'z-[90]' : 'z-40'} bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="base-situation-title"
    >
      <div
        data-testid="base-situation-dialog"
        className="w-full sm:w-[min(560px,92vw)] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700/80 bg-[#0E1521] shadow-2xl overflow-hidden min-w-0"
      >
        {/* Header */}
        <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5 border-b border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded border border-amber-500/40 bg-amber-500/10 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="base-situation-title"
              data-testid="base-situation-title"
              className="font-display text-sm sm:text-base font-bold text-slate-50 truncate"
            >
              {t('command.dialog.title', { base: baseName })}
            </h2>
          </div>

          <button
            type="button"
            data-testid="base-situation-close"
            onClick={onClose}
            aria-label={t('command.dialog.close')}
            className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable dialog body (fits phone screens cleanly) */}
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll px-4 py-3 sm:px-5 space-y-3 min-w-0">
          {/* Kinh tế */}
          {economyMetrics && (
            <section
              data-testid="base-situation-economy"
              className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm min-w-0"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t('command.dialog.sectionEconomy')}
              </h3>
              <div className="font-mono-nums text-slate-200">
                {t('command.dialog.baseFund', {
                  amount: economyMetrics.baseFund.toLocaleString(locale),
                })}
              </div>
              <div className="font-mono-nums text-emerald-300">
                {t('command.dialog.monthlyIncome', {
                  amount: economyMetrics.monthlyIncome.toLocaleString(locale),
                })}
              </div>
              <div className="font-mono-nums text-slate-200">
                {t('command.dialog.monthlyUpkeep', {
                  amount: economyMetrics.monthlyUpkeep.toLocaleString(locale),
                })}
              </div>
              {economyMetrics.deficit !== null && (
                <div className="font-mono-nums text-rose-300 font-semibold">
                  {t('command.dialog.deficit', {
                    amount: economyMetrics.deficit.toLocaleString(locale),
                  })}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-nums text-slate-200">
                <span>
                  {t('command.dialog.garrison', {
                    ready: economyMetrics.garrisonReady,
                    cap: economyMetrics.garrisonCap,
                  })}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  {t('command.dialog.supply', {
                    pct: economyMetrics.supplyPct,
                  })}
                </span>
              </div>
            </section>
          )}

          {/* An ninh */}
          {securityInfo && (
            <section
              data-testid="base-situation-security"
              className="rounded border border-slate-800 bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t('command.dialog.sectionSecurity')}
              </h3>
              <span
                style={{
                  borderColor: securityInfo.colorHex,
                  color: securityInfo.colorHex,
                }}
                className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-900 text-xs font-medium font-mono-nums"
              >
                {securityInfo.label} ({securityInfo.score})
              </span>
            </section>
          )}

          {/* Giao tranh */}
          <section
            data-testid="base-situation-clash"
            className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm min-w-0"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('command.dialog.sectionClash')}
            </h3>
            {raidInfo ? (
              <div className="text-rose-300 font-medium break-words">
                {raidInfo.remainingDays !== null
                  ? t('command.dialog.activeRaid', {
                      other: raidInfo.otherName,
                      duration: formatWorldDuration(raidInfo.remainingDays, lang),
                    })
                  : t('command.dialog.activeRaidNoDeadline', {
                      other: raidInfo.otherName,
                    })}
              </div>
            ) : (
              <div className="text-slate-300">
                {t('command.dialog.noClash')}
              </div>
            )}
            {frontierPairs.map((pair) => (
              <div
                key={pair.hostileId}
                className="font-mono-nums text-xs text-slate-300 break-words"
              >
                {t('command.dialog.frontierTension', {
                  other: pair.hostileName,
                  tension: pair.tension,
                  chance: pair.chancePct,
                })}
              </div>
            ))}
          </section>

          {/* Trưởng căn cứ */}
          <section
            data-testid="base-situation-manager"
            className="rounded border border-slate-800 bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('command.dialog.sectionManager')}
            </h3>
            <span className="text-slate-100 font-medium break-words">
              {managerDisplay}
            </span>
          </section>

          {reason && (
            <p
              data-testid="base-situation-reason"
              className="text-xs text-rose-300 font-medium"
            >
              {reason}
            </p>
          )}
        </div>

        {/* Footer: 4 decision buttons + secondary "Xem trên bản đồ" */}
        <div className="px-4 py-3 sm:px-5 border-t border-slate-800/80 bg-[#0B111C] flex flex-col gap-2 min-w-0">
          {item.status === 'open' && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <button data-tone="auto"
                type="button"
                data-testid="base-situation-btn-council"
                onClick={() => handleDecision('council')}
                className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              ><BtnIcon n="auto" gap />
                {t('command.inbox.btnCouncil')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="base-situation-btn-approve"
                onClick={() => handleDecision('approve')}
                className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              ><BtnIcon n="ok" gap />
                {t('command.inbox.btnApprove')}
              </button>
              <button data-tone="buy"
                type="button"
                data-testid="base-situation-btn-commander"
                onClick={() => handleDecision('commander')}
                className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              ><BtnIcon n="buy" gap />
                {t('command.inbox.btnCommander')}
              </button>
              <button data-tone="stop"
                type="button"
                data-testid="base-situation-btn-reject"
                onClick={() => handleDecision('reject')}
                className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              ><BtnIcon n="no" gap />
                {t('command.inbox.btnReject')}
              </button>
            </div>
          )}

          {!inBattle && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button data-tone="see"
                type="button"
                data-testid="base-situation-view-map"
                disabled={!visible}
                title={!visible ? t('command.chip.notVisible') : undefined}
                onClick={handleViewOnMap}
                className="min-h-[44px] md:min-h-[34px] px-3.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
              ><BtnIcon n="map" gap />
                {t('command.dialog.viewOnMap')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
