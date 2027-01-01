import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import { getBuildingDisplayName } from '../../data/baseBuildings';
import { getMapNodes } from '../../data/maps';
import {
  classifyBaseAidRequests,
  computeAidBudgets,
  getBuildReserve,
  getEffectivePolicy,
} from '../../engine/baseGovernment';
import { getBaseJobsView } from '../../engine/baseJobs';
import {
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildAidPriorityConfig,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
  sanitizeBaseLifeRelocationConfig,
} from '../../engine/baseLifeConfig';
import { getBaseEffectivePopCap } from '../../engine/capitalScale';
import { getSectorFaction } from '../../engine/frontline';
import {
  getCampBuildingLevel,
  getCampCapacityPctForLevel,
  getCampOccupancy,
} from '../../engine/refugeeCamp';
import {
  getLoyaltyPct,
  getNationHappiness,
} from '../../engine/residentMood';
import { getBaseTransportFleetView } from '../../engine/transportFleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseAidPriorityLevel,
  BaseLifeLastPopMonth,
  FactionGovAidMonthState,
  RelocationOrder,
  ResidentsLogKind,
} from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { RelocationOrderDialog } from './RelocationOrderDialog';

type LogFilterKey = 'all' | 'settle' | 'relocate' | 'refugee' | 'camp' | 'policy';

const LOG_FILTERS: readonly LogFilterKey[] = [
  'all',
  'settle',
  'relocate',
  'refugee',
  'camp',
  'policy',
];

function computeMonthlyPopDelta(m: BaseLifeLastPopMonth | undefined): number {
  if (!m) return 0;
  return (
    Math.round(m.born ?? 0) +
    Math.round(m.arrived ?? 0) +
    Math.round(m.movedIn ?? 0) +
    Math.round(m.refugeesIn ?? 0) -
    Math.round(m.died ?? 0) -
    Math.round(m.left ?? 0) -
    Math.round(m.movedOut ?? 0)
  );
}

function formatSigned(n: number, locale: string): string {
  if (n > 0) return `+${n.toLocaleString(locale)}`;
  if (n < 0) return `-${Math.abs(n).toLocaleString(locale)}`;
  return '0';
}

interface AidRequestRow {
  sectorId: string;
  buildingId: string;
  buildingName: string;
  level: BaseAidPriorityLevel;
  cost: number;
  statusKey: 'waiting' | 'ready' | 'blocked';
  reasonKey: 'none' | 'switchOff' | 'budget' | 'nationFund' | 'emergencyOnly' | 'waitQueue';
}

export function CommandResidentsTab() {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const cancelRelocationOrder = useGameStore((s) => s.cancelRelocationOrder);
  const setMinistryAuto = useGameStore((s) => s.setMinistryAuto);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilterKey>('all');

  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
  const moodCfg = useMemo(
    () => sanitizeBaseLifeMoodConfig(lifeCfg.mood),
    [lifeCfg.mood]
  );
  const campCfg = useMemo(
    () => sanitizeBaseLifeCampConfig(lifeCfg.camp),
    [lifeCfg.camp]
  );
  const relCfg = useMemo(
    () => sanitizeBaseLifeRelocationConfig(lifeCfg.relocation),
    [lifeCfg.relocation]
  );
  const abCfg = useMemo(
    () => sanitizeAutoBuildConfig(lifeCfg.autoBuild),
    [lifeCfg.autoBuild]
  );
  const aidCfg = useMemo(
    () => sanitizeAutoBuildAidConfig(abCfg.aid),
    [abCfg.aid]
  );
  const prioCfg = useMemo(
    () => sanitizeAutoBuildAidPriorityConfig(aidCfg.priority),
    [aidCfg.priority]
  );

  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const alliedBases = useMemo(() => {
    return getMapNodes().filter((node) => {
      const st = pilot.baseStates?.[node.id];
      return (
        st &&
        getSectorFaction(pilot, node.id) === 'allied' &&
        st.status === 'operational' &&
        Boolean(st.life)
      );
    });
  }, [pilot]);

  const nationHappiness = useMemo(
    () => getNationHappiness(pilot, 'allied', lifeCfg, alliedBases),
    [pilot, lifeCfg, alliedBases]
  );

  const baseRows = useMemo(() => {
    return alliedBases.map((node) => {
      const life = pilot.baseStates[node.id].life!;
      const pop = Math.max(0, Math.floor(life.pop ?? 0));
      const popCap = Math.max(
        1,
        getBaseEffectivePopCap(life, node.baseType, lifeCfg)
      );
      const popPct = Math.round((pop / popCap) * 100);
      const delta = computeMonthlyPopDelta(life.lastPopMonth);
      const refugeesIn = Math.max(0, Math.round(life.lastPopMonth?.refugeesIn ?? 0));
      const happiness = Math.round(
        typeof life.happiness === 'number' && Number.isFinite(life.happiness)
          ? life.happiness
          : moodCfg.startHappiness
      );
      const loyalty = Math.round(
        getLoyaltyPct(life, node.baseType, lifeCfg, {
          baseTypesCfg: adminConfig?.baseTypes,
          baseTypeVariant: node.baseTypeVariant,
        })
      );
      const jobsView = getBaseJobsView(life, node.baseType, lifeCfg, {
        baseTypesCfg: adminConfig?.baseTypes,
        baseTypeVariant: node.baseTypeVariant,
        happiness,
      });
      const unemploymentPct = Math.round(jobsView.unemploymentPct);
      const policyValue = life.refugeePolicy?.value ?? 'can_bang';
      const policyAuto = (life.refugeePolicy?.mode ?? 'auto') === 'auto';

      const campLv = getCampBuildingLevel(life);
      const campCapPct = getCampCapacityPctForLevel(campLv, lifeCfg);
      const campCap = Math.round((popCap * campCapPct) / 100);
      const campPop = Math.max(0, Math.round(life.camp?.pop ?? 0));
      const campOcc = getCampOccupancy(campPop, campCap);
      const hasCamp = campCfg.enabled && (campLv > 0 || campPop > 0);

      const transport = getBaseTransportFleetView(
        life,
        node.baseType,
        lifeCfg,
        currentDay
      );
      const socialFund = Math.max(0, Math.round(life.socialFund ?? 0));

      return {
        node,
        pop,
        popCap,
        popPct,
        delta,
        refugeesIn,
        happiness,
        loyalty,
        unemploymentPct,
        policyValue,
        policyAuto,
        hasCamp,
        campPop,
        campCap,
        campPct: Math.round(campOcc.occupancyPct),
        transportIdle: transport.idleFleets,
        transportTotal: transport.totalFleets,
        socialFund,
      };
    });
  }, [alliedBases, pilot.baseStates, lifeCfg, moodCfg.startHappiness, adminConfig?.baseTypes, campCfg, currentDay]);

  const totalPop = useMemo(
    () => baseRows.reduce((sum, r) => sum + r.pop, 0),
    [baseRows]
  );
  const totalDelta = useMemo(
    () => baseRows.reduce((sum, r) => sum + r.delta, 0),
    [baseRows]
  );
  const totalRefugeesMonth = useMemo(
    () => baseRows.reduce((sum, r) => sum + r.refugeesIn, 0),
    [baseRows]
  );
  const totalSocialFund = useMemo(
    () => baseRows.reduce((sum, r) => sum + r.socialFund, 0),
    [baseRows]
  );

  const alliedTransit = useMemo(() => {
    const items = pilot.residents?.transit ?? [];
    return items.filter((e) => e.faction === 'allied' && e.count > 0);
  }, [pilot.residents?.transit]);

  const totalMoving = useMemo(
    () => alliedTransit.reduce((sum, e) => sum + Math.max(0, Math.round(e.count)), 0),
    [alliedTransit]
  );

  const alliedOrders = useMemo(() => {
    const orders = pilot.residents?.orders ?? [];
    return orders
      .filter((o) => o.faction === 'allied')
      .sort((a, b) => {
        const aRank = a.status === 'active' ? 0 : 1;
        const bRank = b.status === 'active' ? 0 : 1;
        if (aRank !== bRank) return aRank - bRank;
        return b.startDay - a.startDay;
      });
  }, [pilot.residents?.orders]);

  const orderById = useMemo(() => {
    const map = new Map<string, RelocationOrder>();
    for (const o of alliedOrders) map.set(o.id, o);
    return map;
  }, [alliedOrders]);

  const ministryAuto = pilot.residents?.ministryAuto ?? relCfg.ministryAuto;
  const reputation = Math.round(pilot.residents?.reputation?.allied ?? 0);

  const aidRows = useMemo<AidRequestRow[]>(() => {
    const catalogById = new Map(
      lifeCfg.buildings.catalog.map((def) => [def.id, def])
    );
    const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
    const existingAid = pilot.govAidState?.allied;
    const factionAid: FactionGovAidMonthState =
      existingAid && existingAid.month === currentMonth
        ? existingAid
        : {
            month: currentMonth,
            fundSnapshot: Math.max(0, Math.round(pilot.nationFund ?? 0)),
            normalSpent: 0,
            emergencySpent: 0,
            buildingGrants: [],
            reliefBases: [],
          };
    const budgets = computeAidBudgets(
      pilot,
      'allied',
      factionAid,
      aidCfg,
      adminConfig?.nation
    );
    const rows: AidRequestRow[] = [];
    for (const node of alliedBases) {
      const state = pilot.baseStates[node.id];
      const life = state.life!;
      const eff = getEffectivePolicy(pilot, node.id, currentDay, lifeCfg, {
        worldTimeCfg: adminConfig?.worldTime,
        nationCfg: adminConfig?.nation,
        baseSiegeCfg: adminConfig?.baseSiege,
      });
      const reserve = getBuildReserve(life, node, state, lifeCfg);
      const classified = classifyBaseAidRequests({
        pilot,
        node,
        state,
        life,
        faction: 'allied',
        safeDay: currentDay,
        cfg: lifeCfg,
        ab: abCfg,
        aidCfg,
        prioCfg,
        reserve,
        factionAid,
        nationBuffsCfg: adminConfig?.nationBuffs,
        ctx: {
          worldTimeCfg: adminConfig?.worldTime,
          nationCfg: adminConfig?.nation,
          baseSiegeCfg: adminConfig?.baseSiege,
        },
        eff,
      });
      if (!classified.level || classified.candidates.length === 0) continue;
      const top = classified.candidates[0];
      const def = catalogById.get(top.buildingId);
      const buildingName = def
        ? lang === 'en'
          ? def.nameEn
          : getBuildingDisplayName(def, top.nextLevel)
        : top.buildingId;

      let statusKey: AidRequestRow['statusKey'] = 'waiting';
      let reasonKey: AidRequestRow['reasonKey'] = 'waitQueue';
      if (!aidCfg.enabled) {
        statusKey = 'blocked';
        reasonKey = 'switchOff';
      } else if (
        classified.level !== 'khan_cap' &&
        budgets.normalRemaining < top.cost
      ) {
        statusKey = 'blocked';
        reasonKey = budgets.normalRemaining <= 0 ? 'budget' : 'nationFund';
      } else if (
        classified.level === 'khan_cap' &&
        budgets.emergencyRemaining < top.cost
      ) {
        statusKey = 'blocked';
        reasonKey = budgets.emergencyRemaining <= 0 ? 'budget' : 'nationFund';
      } else {
        statusKey = 'ready';
        reasonKey = 'none';
      }

      rows.push({
        sectorId: node.id,
        buildingId: top.buildingId,
        buildingName,
        level: classified.level,
        cost: top.cost,
        statusKey,
        reasonKey,
      });
    }
    return rows;
  }, [alliedBases, pilot, currentDay, lifeCfg, abCfg, aidCfg, prioCfg, adminConfig, lang]);

  const filteredLogs = useMemo(() => {
    const raw = (pilot.residents?.log ?? [])
      .filter((e) => e.faction === 'allied')
      .slice()
      .reverse();
    if (logFilter === 'all') return raw;
    return raw.filter((e) => e.kind === (logFilter as ResidentsLogKind));
  }, [pilot.residents?.log, logFilter]);

  const formatLentSummary = (order: RelocationOrder | undefined): string | null => {
    const lent = order?.lentFleets;
    if (!lent || lent.length === 0) return null;
    return lent
      .map(
        (l) =>
          `${safeGetSectorDisplayName(lang, l.lenderId)} (${l.count})`
      )
      .join(', ');
  };

  return (
    <div data-testid="command-residents-tab" className="space-y-4 min-w-0">
      {/* ITEM 1 — Nation residents KPI header + Bộ An dân auto switch */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-3 min-w-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 min-w-0">
          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.pop')}
            </p>
            <p
              data-testid="residents-kpi-pop"
              className="text-sm font-mono-nums font-bold text-slate-100 break-words"
            >
              {totalPop.toLocaleString(locale)}
            </p>
            <p
              data-testid="residents-kpi-pop-delta"
              className={`text-[11px] font-mono-nums ${
                totalDelta > 0
                  ? 'text-emerald-300'
                  : totalDelta < 0
                    ? 'text-rose-300'
                    : 'text-slate-400'
              }`}
            >
              {t('command.residents.kpi.popDelta', {
                delta: formatSigned(totalDelta, locale),
              })}
            </p>
          </div>

          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0 space-y-1">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.happiness')}
            </p>
            <p
              data-testid="residents-kpi-happiness"
              className="text-sm font-mono-nums font-bold text-teal-200"
            >
              {Math.round(nationHappiness).toLocaleString(locale)}/100
            </p>
            <div
              role="progressbar"
              aria-valuenow={Math.round(nationHappiness)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t('command.residents.kpi.happiness')}
              className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden"
            >
              <div
                data-testid="residents-kpi-happiness-bar"
                className="h-full bg-teal-400"
                style={{
                  width: `${Math.max(0, Math.min(100, Math.round(nationHappiness)))}%`,
                }}
              />
            </div>
          </div>

          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.reputation')}
            </p>
            <p
              data-testid="residents-kpi-reputation"
              className="text-sm font-mono-nums font-bold text-slate-100"
            >
              {reputation.toLocaleString(locale)}
            </p>
          </div>

          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.moving')}
            </p>
            <p
              data-testid="residents-kpi-moving"
              className="text-sm font-mono-nums font-bold text-amber-200"
            >
              {totalMoving.toLocaleString(locale)}
            </p>
          </div>

          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.refugeesMonth')}
            </p>
            <p
              data-testid="residents-kpi-refugees"
              className="text-sm font-mono-nums font-bold text-sky-200"
            >
              {totalRefugeesMonth.toLocaleString(locale)}
            </p>
          </div>

          <div className="rounded border border-slate-800/90 bg-[#090E18] p-2.5 min-w-0">
            <p className="text-[11px] text-slate-400">
              {t('command.residents.kpi.socialFund')}
            </p>
            <p
              data-testid="residents-kpi-social-fund"
              className="text-sm font-mono-nums font-bold text-amber-100 break-words"
            >
              {totalSocialFund.toLocaleString(locale)} CR
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70 min-w-0">
          <button
            type="button"
            role="switch"
            aria-checked={ministryAuto}
            data-testid="residents-ministry-switch"
            onClick={() => setMinistryAuto(!ministryAuto)}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              ministryAuto
                ? 'border-teal-500/60 bg-teal-500/15 text-teal-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          ><BtnIcon n="auto" />
            <span>{t('command.residents.ministryAuto')}:</span>
            <span>
              {t(
                ministryAuto
                  ? 'command.residents.ministryOn'
                  : 'command.residents.ministryOff'
              )}
            </span>
          </button>

          <button data-tone="move"
            type="button"
            data-testid="residents-create-order-btn"
            disabled={alliedBases.length < 2}
            onClick={() => setDialogOpen(true)}
            className="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500 text-sky-100 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
          ><BtnIcon n="move" gap />
            {t('command.residents.createOrderBtn')}
          </button>
        </div>

        {feedback && (
          <p
            data-testid="residents-feedback"
            className="text-xs font-medium text-emerald-300 break-words"
          >
            {feedback}
          </p>
        )}
      </div>

      {/* ITEM 2 — Per allied base table (PC) & cards (phone) */}
      {baseRows.length === 0 ? (
        <p className="text-xs text-slate-400">{t('command.residents.noBases')}</p>
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/75">
            <table
              data-testid="residents-bases-table"
              className="w-full text-left text-xs border-collapse"
            >
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="py-2 px-3">{t('command.residents.col.base')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.popCap')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.monthChange')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.happiness')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.loyalty')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.unemployment')}</th>
                  <th className="py-2 px-2">{t('command.residents.col.refugeePolicy')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.camp')}</th>
                  <th className="py-2 px-2 text-right">{t('command.residents.col.transport')}</th>
                  <th className="py-2 px-3 text-right">{t('command.residents.col.socialFund')}</th>
                </tr>
              </thead>
              <tbody>
                {baseRows.map((row) => (
                  <tr
                    key={row.node.id}
                    data-testid={`residents-base-row-${row.node.id}`}
                    className="border-b border-slate-800/60 hover:bg-slate-800/30"
                  >
                    <td className="py-2 px-3 whitespace-nowrap">
                      <BaseLinkChip sectorId={row.node.id} />
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-slate-100 whitespace-nowrap">
                      {row.pop.toLocaleString(locale)}/{row.popCap.toLocaleString(locale)} ({row.popPct}%)
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono-nums whitespace-nowrap ${
                        row.delta > 0
                          ? 'text-emerald-300'
                          : row.delta < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatSigned(row.delta, locale)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-teal-200 whitespace-nowrap">
                      {row.happiness}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-slate-200 whitespace-nowrap">
                      {row.loyalty}%
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-slate-200 whitespace-nowrap">
                      {row.unemploymentPct}%
                    </td>
                    <td className="py-2 px-2 text-slate-200 whitespace-nowrap">
                      {t(`command.residents.policy.${row.policyValue}` as TranslationKey)}
                      {row.policyAuto ? ` (${t('command.residents.policy.autoTag')})` : ''}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-slate-200 whitespace-nowrap">
                      {row.hasCamp
                        ? `${row.campPop.toLocaleString(locale)} (${row.campPct}%)`
                        : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-nums text-slate-200 whitespace-nowrap">
                      {row.transportIdle}/{row.transportTotal}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-nums text-amber-100 whitespace-nowrap">
                      {row.socialFund.toLocaleString(locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            data-testid="residents-bases-cards"
            className="md:hidden flex flex-col gap-2 min-w-0"
          >
            {baseRows.map((row) => (
              <div
                key={row.node.id}
                data-testid={`residents-base-card-${row.node.id}`}
                className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 space-y-2 text-xs min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <BaseLinkChip sectorId={row.node.id} />
                  <span
                    className={`font-mono-nums font-semibold ${
                      row.delta > 0
                        ? 'text-emerald-300'
                        : row.delta < 0
                          ? 'text-rose-300'
                          : 'text-slate-400'
                    }`}
                  >
                    {formatSigned(row.delta, locale)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] min-w-0">
                  <span className="text-slate-400">
                    {t('command.residents.col.popCap')}:{' '}
                    <span className="font-mono-nums text-slate-100">
                      {row.pop.toLocaleString(locale)}/{row.popCap.toLocaleString(locale)} ({row.popPct}%)
                    </span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.happiness')}:{' '}
                    <span className="font-mono-nums text-teal-200">{row.happiness}</span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.loyalty')}:{' '}
                    <span className="font-mono-nums text-slate-100">{row.loyalty}%</span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.unemployment')}:{' '}
                    <span className="font-mono-nums text-slate-100">{row.unemploymentPct}%</span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.refugeePolicy')}:{' '}
                    <span className="text-slate-100">
                      {t(`command.residents.policy.${row.policyValue}` as TranslationKey)}
                    </span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.camp')}:{' '}
                    <span className="font-mono-nums text-slate-100">
                      {row.hasCamp
                        ? `${row.campPop.toLocaleString(locale)} (${row.campPct}%)`
                        : '—'}
                    </span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.transport')}:{' '}
                    <span className="font-mono-nums text-slate-100">
                      {row.transportIdle}/{row.transportTotal}
                    </span>
                  </span>
                  <span className="text-slate-400">
                    {t('command.residents.col.socialFund')}:{' '}
                    <span className="font-mono-nums text-amber-100">
                      {row.socialFund.toLocaleString(locale)}
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ITEM 3a — Moving rows */}
      <div
        data-testid="residents-transit-block"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2 min-w-0"
      >
        <h3 className="text-xs font-bold text-slate-100">
          {t('command.residents.transit.title', { count: alliedTransit.length })}
        </h3>
        {alliedTransit.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.residents.transit.empty')}
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs min-w-0">
            {alliedTransit.map((entry, idx) => {
              const order = entry.relayOrderId
                ? orderById.get(entry.relayOrderId)
                : undefined;
              const via = order?.relayVia ?? (entry.relayFinalTo ? entry.to : undefined);
              const lentDetail = formatLentSummary(order);
              const daysLeft = Math.max(0, Math.ceil(entry.arriveDay - currentDay));
              return (
                <li
                  key={`${entry.from}-${entry.to}-${entry.kind}-${idx}`}
                  data-testid={`residents-transit-row-${idx}`}
                  className="rounded border border-slate-800/80 bg-[#090E18] px-3 py-2 space-y-0.5 min-w-0 break-words"
                >
                  <p className="font-mono-nums text-slate-100 break-words">
                    {t('command.residents.transit.row', {
                      from: safeGetSectorDisplayName(lang, entry.from),
                      to: safeGetSectorDisplayName(lang, entry.relayFinalTo ?? entry.to),
                      n: Math.round(entry.count).toLocaleString(locale),
                      kind: t(
                        `command.residents.transit.kind.${entry.kind}` as TranslationKey
                      ),
                      days: daysLeft.toLocaleString(locale),
                    })}
                  </p>
                  {via && (
                    <p className="text-[11px] text-sky-300">
                      {t('command.residents.transit.relay', {
                        via: safeGetSectorDisplayName(lang, via),
                      })}
                    </p>
                  )}
                  {lentDetail && (
                    <p className="text-[11px] text-amber-200">
                      {t('command.residents.transit.lent', { detail: lentDetail })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ITEM 3b — Relocation orders with [Hủy] */}
      <div
        data-testid="residents-orders-block"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2 min-w-0"
      >
        <h3 className="text-xs font-bold text-slate-100">
          {t('command.residents.orders.title', { count: alliedOrders.length })}
        </h3>
        {alliedOrders.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.residents.orders.empty')}
          </p>
        ) : (
          <ul className="space-y-2 text-xs min-w-0">
            {alliedOrders.map((order) => {
              const lentDetail = formatLentSummary(order);
              const fromName = safeGetSectorDisplayName(lang, order.from);
              const toName = safeGetSectorDisplayName(lang, order.to);
              return (
                <li
                  key={order.id}
                  data-testid={`residents-order-row-${order.id}`}
                  className="rounded border border-slate-800/80 bg-[#090E18] px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-mono-nums text-slate-100 break-words">
                      {t('command.residents.orders.row', {
                        from: fromName,
                        to: toName,
                        fleets: order.fleets.toLocaleString(locale),
                        done: Math.round(order.daysDone ?? 0).toLocaleString(locale),
                        total: order.days.toLocaleString(locale),
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                      <span>
                        {t(
                          `command.residents.orders.by.${order.by}` as TranslationKey
                        )}
                      </span>
                      <span>
                        {t(
                          `command.residents.orders.status.${order.status}` as TranslationKey
                        )}
                      </span>
                      {order.relayVia && (
                        <span className="text-sky-300">
                          {t('command.residents.transit.relay', {
                            via: safeGetSectorDisplayName(lang, order.relayVia),
                          })}
                        </span>
                      )}
                      {lentDetail && (
                        <span className="text-amber-200">
                          {t('command.residents.transit.lent', {
                            detail: lentDetail,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                  {order.status === 'active' && (
                    <button data-tone="quiet"
                      type="button"
                      data-testid={`residents-order-cancel-${order.id}`}
                      onClick={() => {
                        cancelRelocationOrder(order.id);
                        setFeedback(
                          t('command.residents.orders.cancelledFeedback', {
                            from: fromName,
                            to: toName,
                          })
                        );
                      }}
                      className="min-h-[44px] px-3 rounded-lg border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer shrink-0"
                    ><BtnIcon n="cancel" gap />
                      {t('command.residents.orders.cancelBtn')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ITEM 3c — View-only "Xin hỗ trợ xây dựng" */}
      <div
        data-testid="residents-aid-requests-block"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2 min-w-0"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-100">
            {t('command.residents.aid.title')}
          </h3>
          <span className="text-[11px] text-slate-400 break-words">
            {t('command.residents.aid.note')}
          </span>
        </div>
        {aidRows.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.residents.aid.empty')}
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs min-w-0">
            {aidRows.map((row) => (
              <li
                key={`${row.sectorId}-${row.buildingId}`}
                data-testid={`residents-aid-row-${row.sectorId}`}
                className="rounded border border-slate-800/80 bg-[#090E18] px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-slate-100 font-medium break-words">
                    {safeGetSectorDisplayName(lang, row.sectorId)} · {row.buildingName}{' '}
                    <span className="font-mono-nums text-amber-200">
                      ({row.cost.toLocaleString(locale)} CR)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400 break-words">
                    {t('command.residents.aid.col.priority')}:{' '}
                    {t(`govAid.level.${row.level}` as TranslationKey)} ·{' '}
                    {t('command.residents.aid.col.status')}:{' '}
                    {t(`command.residents.aid.status.${row.statusKey}` as TranslationKey)} ·{' '}
                    {t('command.residents.aid.col.reason')}:{' '}
                    {t(`command.residents.aid.reason.${row.reasonKey}` as TranslationKey)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ITEM 4 — Residents log with filter chips */}
      <div
        data-testid="residents-log-block"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs font-bold text-slate-100">
          {t('command.residents.log.title')}
        </h3>
        <div
          data-testid="residents-log-filters"
          className="flex flex-wrap gap-2 min-w-0"
        >
          {LOG_FILTERS.map((key) => {
            const active = logFilter === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`residents-log-chip-${key}`}
                aria-pressed={active}
                onClick={() => setLogFilter(key)}
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  active
                    ? 'border-teal-400 bg-teal-500/20 text-teal-100'
                    : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                }`}
              >
                {t(`command.residents.log.filter.${key}` as TranslationKey)}
              </button>
            );
          })}
        </div>
        {filteredLogs.length === 0 ? (
          <p
            data-testid="residents-log-empty"
            className="text-xs text-slate-400"
          >
            {t('command.residents.log.empty')}
          </p>
        ) : (
          <ul
            data-testid="residents-log-list"
            className="space-y-1 text-xs min-w-0"
          >
            {filteredLogs.map((entry, idx) => (
              <li
                key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                data-testid={`residents-log-row-${idx}`}
                className="rounded border border-slate-800/80 bg-[#090E18] px-3 py-1.5 flex flex-wrap items-center gap-2 min-w-0"
              >
                <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 shrink-0">
                  {t(`command.residents.log.kind.${entry.kind}` as TranslationKey)}
                </span>
                <span className="font-mono-nums text-slate-200 break-words">
                  {entry.otherId
                    ? t('command.residents.log.rowPair', {
                        day: entry.day.toLocaleString(locale),
                        base: safeGetSectorDisplayName(lang, entry.sectorId),
                        other: safeGetSectorDisplayName(lang, entry.otherId),
                        n: Math.round(entry.n).toLocaleString(locale),
                      })
                    : t('command.residents.log.row', {
                        day: entry.day.toLocaleString(locale),
                        base: safeGetSectorDisplayName(lang, entry.sectorId),
                        n: Math.round(entry.n).toLocaleString(locale),
                      })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <RelocationOrderDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        bases={alliedBases}
        pilot={pilot}
        adminConfig={adminConfig}
        currentDay={currentDay}
        onCreated={(fromId, toId) => {
          setFeedback(
            t('command.residents.orders.createdFeedback', {
              from: safeGetSectorDisplayName(lang, fromId),
              to: safeGetSectorDisplayName(lang, toId),
            })
          );
        }}
      />
    </div>
  );
}
