import { BtnIcon } from '../BtnIcon';
import { Fragment, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Landmark,
  PiggyBank,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { getRosterById } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { getBaseBuffView } from '../../engine/baseBuffs';
import { getEffectiveBaseTier } from '../../engine/baseBuildingsEngine';
import {
  computeBaseLifeMonthlyCredits,
  computeBaseLifeMonthlyWarPoints,
  computeBaseMonthlyUpkeep,
  getBaseGarrisonCap,
} from '../../engine/baseEconomy';
import {
  computeAidBudgets,
  getBaseGovLine,
  getGovernmentStatus,
} from '../../engine/baseGovernment';
import { getSecurityBand } from '../../engine/baseLife';
import {
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseEffectivePopCap } from '../../engine/capitalScale';
import { getBaseSiege } from '../../engine/baseSiege';
import { getSectorFaction } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseGovEmergencyReason,
  BaseGovPolicyId,
  FactionGovAidMonthState,
} from '../../types/game';
import { formatWorldMonthYear } from '../../utils/worldDateFormat';
import { BaseBuffChip, BaseBuffList } from '../base/BaseBuffList';
import { TakeoverStatusLine } from '../base/TakeoverStatusLine';
import { BaseAidDialog } from './BaseAidDialog';
import { BaseInfoDialog } from './BaseInfoDialog';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { CommandFreelancerBlock } from './CommandFreelancerBlock';
import { TradeRoutesCommandBlock } from './TradeRoutesBlock';

type GovFilterMode = 'waiting' | 'emergency' | null;

function PolicyBadge({
  policy,
  label,
}: {
  policy: BaseGovPolicyId;
  label: string;
}) {
  const Icon =
    policy === 'khan_cap'
      ? AlertTriangle
      : policy === 'tiet_kiem'
        ? PiggyBank
        : policy === 'quoc_phong'
          ? Shield
          : TrendingUp;
  const tone =
    policy === 'khan_cap'
      ? 'border-rose-500/70 bg-rose-500/15 text-rose-200'
      : policy === 'tiet_kiem'
        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
        : policy === 'quoc_phong'
          ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
          : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 ${tone}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function CommandBasesTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const [aidSectorId, setAidSectorId] = useState<string | null>(null);
  const [aidConfirmMsg, setAidConfirmMsg] = useState<string | null>(null);
  const [openInfoSectorId, setOpenInfoSectorId] = useState<string | null>(null);
  const [govFilter, setGovFilter] = useState<GovFilterMode>(null);
  const [expandedDetailSectorId, setExpandedDetailSectorId] = useState<
    string | null
  >(null);
  const [expandedBuffSectorId, setExpandedBuffSectorId] = useState<string | null>(
    null
  );
  const toggleBuffRow = (sectorId: string) => {
    setExpandedBuffSectorId((prev) => (prev === sectorId ? null : sectorId));
  };
  const toggleDetailRow = (sectorId: string) => {
    setExpandedDetailSectorId((prev) => (prev === sectorId ? null : sectorId));
  };
  const toggleGovFilter = (mode: 'waiting' | 'emergency') => {
    setGovFilter((prev) => (prev === mode ? null : mode));
  };

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const abCfg = sanitizeAutoBuildConfig(lifeCfg.autoBuild);
  const aidCfg = sanitizeAutoBuildAidConfig(abCfg.aid);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const showManagers = nationCfg.switches.managers;
  const economyEnabled = lifeCfg.switches.economy;
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const daysPerMonth = Math.max(
    1,
    Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30)
  );
  const currentMonth = Math.floor(rawWorldDay / daysPerMonth) + 1;
  const govCtx = {
    nationCfg: adminConfig?.nation,
    baseSiegeCfg: adminConfig?.baseSiege,
    baseTypesCfg: adminConfig?.baseTypes,
    worldTimeCfg: adminConfig?.worldTime,
  };

  const rows = getMapNodes()
    .filter((node) => getSectorFaction(pilot, node.id) === 'allied')
    .map((node) => {
      const baseState = pilot.baseStates?.[node.id];
      const life = baseState?.life;
      const name = safeGetSectorDisplayName(lang, node.id);
      const tier = life
        ? getEffectiveBaseTier(life, lifeCfg, node.baseType)
        : Math.max(1, Math.round(lifeCfg.startTierByType[node.baseType] ?? 1));
      const mods = life
        ? getBaseModifiers(
            {
              baseType: node.baseType,
              tier: life.tier,
              traits: life.traits,
              buildings: life.buildings
                .filter((b) => b.level > 0)
                .map((b) => ({
                  id: b.id,
                  level: b.level,
                  prebuilt: b.prebuilt,
                })),
              pop: life.pop,
              garrison: life.garrison,
              support: life.support,
              effects: life.effectRows,
            },
            lifeCfg
          )
        : null;
      const basePopCap = getBaseEffectivePopCap(life, node.baseType, lifeCfg, 100);
      const popCap = getBaseEffectivePopCap(
        life,
        node.baseType,
        lifeCfg,
        mods?.popCapMultPct ?? 100
      );
      const pop = Math.max(
        0,
        Math.round(
          life?.pop ??
            Math.round(basePopCap * (lifeCfg.population.startPopPct / 100))
        )
      );
      const popPctExact = (pop / popCap) * 100;
      const popPct = Math.max(0, Math.min(100, Math.round(popPctExact)));
      const popBarClass =
        popPctExact < 10
          ? 'bg-red-500'
          : popPctExact < 30
            ? 'bg-amber-400'
            : 'bg-emerald-500';
      const baseWpMult = nationCfg.switches.battleFund
        ? (nationCfg.battleFund.baseWpMonthlyMult ?? 10)
        : 0;
      const monthlyCr = baseState
        ? computeBaseLifeMonthlyCredits(node, baseState, lifeCfg)
        : 0;
      const monthlyWp =
        baseState && baseWpMult > 0
          ? computeBaseLifeMonthlyWarPoints(node, baseState, lifeCfg, baseWpMult)
          : 0;
      const score = Math.round(life?.score ?? 0);
      const { band } = getSecurityBand(score, lifeCfg);
      const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;
      const fund = Math.max(0, Math.round(life?.fund ?? 0));
      const fundWp = Math.max(0, Math.round(life?.fundWp ?? 0));
      const upkeep = life ? computeBaseMonthlyUpkeep(life, lifeCfg) : 0;
      const underAttack = Boolean(baseState?.underAttack);
      const siege = getBaseSiege(
        baseState,
        node.baseType,
        adminConfig?.baseSiege,
        lifeCfg
      );
      const statusKind: 'under_attack' | 'besieged' | null = underAttack
        ? 'under_attack'
        : siege.hp < siege.maxHp || siege.shield < siege.maxShield
          ? 'besieged'
          : null;
      const danger = fund === 0 || fund < upkeep || underAttack;

      const garrisonReady = Math.max(0, Math.round(life?.garrison?.ready ?? 0));
      const garrisonCap = life
        ? getBaseGarrisonCap(life, node.baseType, lifeCfg)
        : 0;
      const supply = Math.round(life?.supply ?? 0);

      let managersText = t('command.bases.deputy');
      if (showManagers) {
        const managerIds = getBaseManagers(pilot, node.id);
        if (managerIds.length > 0) {
          managersText = managerIds
            .map((id) => getRosterById(id)?.name ?? id)
            .join(', ');
        }
      }

      const activeBuildings = (life?.buildings ?? [])
        .filter((b) => b.doneDay !== null && b.doneDay !== undefined)
        .sort((a, b) => (a.doneDay ?? 0) - (b.doneDay ?? 0));
      let buildingText = '—';
      if (activeBuildings.length > 0) {
        const earliest = activeBuildings[0];
        const def = lifeCfg.buildings.catalog.find(
          (d) => d.id === earliest.id
        );
        const buildingName =
          lang === 'en'
            ? (def?.nameEn ?? earliest.id)
            : (def?.nameVi ?? earliest.id);
        const daysLeft = Math.max(
          0,
          Math.ceil((earliest.doneDay as number) - rawWorldDay)
        );
        buildingText =
          activeBuildings.length > 1
            ? t('baseScreen.buildings.multiRunning', {
                count: activeBuildings.length,
                name: buildingName,
                days: daysLeft,
              })
            : t('command.bases.buildingProgress', {
                name: buildingName,
                days: daysLeft,
              });
      }

      const govLine = getBaseGovLine(
        pilot,
        node.id,
        rawWorldDay,
        lifeCfg,
        adminConfig?.nationBuffs,
        govCtx,
        lang
      );
      const govStatus = getGovernmentStatus(
        pilot,
        node.id,
        lifeCfg,
        adminConfig?.nationBuffs,
        govCtx
      );
      const emergencyReason: BaseGovEmergencyReason | null =
        govStatus.emergencyReason;
      const isWaitingMoney =
        govLine.waitReason === 'money' || govLine.aidAsk > 0;
      const isEmergency = govLine.policy === 'khan_cap';

      let lastPopMonthTooltip: string | undefined;
      if (life?.lastPopMonth) {
        const lpm = life.lastPopMonth;
        const endPop = lpm.endPop ?? pop;
        const net = lpm.born - lpm.died + lpm.arrived - lpm.left;
        const prevPop = endPop - net;
        const pctRaw =
          prevPop > 0
            ? Math.round((net / prevPop) * 1000) / 10
            : net > 0
              ? 100
              : 0;
        const sign = pctRaw > 0 ? '+' : pctRaw < 0 ? '−' : '+';
        const pctAbs = Math.abs(pctRaw).toLocaleString(locale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
        const monthYear = formatWorldMonthYear(
          lpm.monthIndex ?? 1,
          adminConfig?.worldTime,
          lang
        );
        lastPopMonthTooltip = t('command.bases.popLastMonthTooltip', {
          monthYear,
          pop: Math.round(endPop).toLocaleString(locale),
          pctStr: `${sign}${pctAbs}%`,
          born: Math.round(lpm.born).toLocaleString(locale),
          died: Math.round(lpm.died).toLocaleString(locale),
          arrived: Math.round(lpm.arrived).toLocaleString(locale),
          left: Math.round(lpm.left).toLocaleString(locale),
        });
      }

      return {
        sectorId: node.id,
        name,
        tier,
        pop,
        popCap,
        popPct,
        popBarClass,
        lastPopMonthTooltip,
        monthlyCr,
        monthlyWp,
        score,
        underAttack,
        statusKind,
        danger,
        bandColor: band.colorHex,
        bandLabel,
        fund,
        fundWp,
        garrisonReady,
        garrisonCap,
        supply,
        managersText,
        buildingText,
        govLine,
        emergencyReason,
        isWaitingMoney,
        isEmergency,
        buffs: getBaseBuffView(pilot, node.id, lang, adminConfig?.baseBuffs),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-400">
        {t('command.bases.empty')}
      </div>
    );
  }

  // Monthly faction gov report + remaining aid budget + live aid-ask totals
  const monthReport = (pilot.govReport ?? []).find(
    (r) => r.month === currentMonth
  );
  const reportBuilds = Math.max(0, Math.round(monthReport?.builds ?? 0));
  const reportSpentCr = Math.max(0, Math.round(monthReport?.spentCr ?? 0));
  const reportAids = Math.max(0, Math.round(monthReport?.aids ?? 0));
  const reportAidCr = Math.max(0, Math.round(monthReport?.aidCr ?? 0));

  const alliedAidMonth: FactionGovAidMonthState =
    pilot.govAidState?.allied?.month === currentMonth
      ? pilot.govAidState.allied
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
    alliedAidMonth,
    aidCfg,
    adminConfig?.nation
  );
  const aidRemainingCr = budgets.normalRemaining + budgets.emergencyRemaining;

  const askingRows = rows.filter((r) => r.govLine.aidAsk > 0);
  const askingCount = askingRows.length;
  const askingTotalCr = askingRows.reduce(
    (acc, r) => acc + r.govLine.aidAsk,
    0
  );
  const waitingCount = rows.filter((r) => r.isWaitingMoney).length;
  const emergencyCount = rows.filter((r) => r.isEmergency).length;

  const filteredRows =
    govFilter === 'waiting'
      ? rows.filter((r) => r.isWaitingMoney)
      : govFilter === 'emergency'
        ? rows.filter((r) => r.isEmergency)
        : rows;

  const renderGovLine2Text = (row: (typeof rows)[number]) => {
    if (row.isWaitingMoney) {
      return t('command.bases.govRowWaiting', {
        fund: row.govLine.fund.toLocaleString(locale),
        aidAsk: row.govLine.aidAsk.toLocaleString(locale),
        short: row.govLine.short.toLocaleString(locale),
      });
    }
    return t('command.bases.govRowNormal', {
      fund: row.govLine.fund.toLocaleString(locale),
      spent: row.govLine.spent.toLocaleString(locale),
      aid: row.govLine.aid.toLocaleString(locale),
    });
  };

  const renderWaitReasonText = (reason: (typeof rows)[number]['govLine']['waitReason']) => {
    if (!reason) return null;
    if (reason === 'money') return t('baseScreen.buildings.reasonMoneyBase');
    if (reason === 'crews') return t('baseScreen.buildings.reasonCrewsBusy');
    if (reason === 'off') return t('command.bases.govWaitOff');
    return t('command.bases.govWaitNothing');
  };

  const renderStatusChips = (row: (typeof rows)[number]) => {
    if (!row.statusKind && !row.danger) return null;
    return (
      <div className="flex flex-wrap items-center gap-1 mt-1">
        {row.statusKind === 'under_attack' && (
          <span
            data-testid={`command-base-status-${row.sectorId}`}
            className="inline-flex items-center px-1.5 py-0.5 rounded border border-rose-500/70 bg-rose-500/15 text-rose-200 text-xs font-medium whitespace-nowrap"
          >
            {t('command.bases.statusUnderAttack')}
          </span>
        )}
        {row.statusKind === 'besieged' && (
          <span
            data-testid={`command-base-status-${row.sectorId}`}
            className="inline-flex items-center px-1.5 py-0.5 rounded border border-amber-500/70 bg-amber-500/15 text-amber-200 text-xs font-medium whitespace-nowrap"
          >
            {t('command.bases.statusBesieged')}
          </span>
        )}
        {row.danger && (
          <span
            data-testid={`command-base-danger-${row.sectorId}`}
            className="inline-flex items-center px-1.5 py-0.5 rounded border border-rose-500/80 bg-rose-600/20 text-rose-200 text-xs font-semibold whitespace-nowrap"
          >
            {t('command.bases.statusDanger')}
          </span>
        )}
      </div>
    );
  };

  const aidButtonClass = (danger: boolean, isPhone: boolean) =>
    `${isPhone ? 'min-h-[44px] w-full' : 'min-h-[32px]'} px-2.5 py-1 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      danger
        ? 'border-rose-500/70 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200'
        : 'border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200'
    }`;

  return (
    <div className="min-w-0 flex flex-col gap-3">
      <CommandFreelancerBlock onOpenBaseInfo={setOpenInfoSectorId} />
      {/* ITEM 1: Top box "Chính quyền tự quyết" (allied bases only) */}
      <section
        data-testid="command-gov-summary"
        className="rounded-lg border border-slate-700/80 bg-slate-900/85 p-3 flex flex-col gap-2 min-w-0"
      >
        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-100">
          <Landmark className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
          <span>{t('command.bases.govTitle')}</span>
        </div>

        <div className="space-y-1 text-xs text-slate-200 min-w-0">
          <p data-testid="command-gov-line1" className="font-mono-nums break-words">
            {t('command.bases.govLine1', {
              builds: reportBuilds.toLocaleString(locale),
              spent: reportSpentCr.toLocaleString(locale),
            })}
          </p>
          <p data-testid="command-gov-line2" className="font-mono-nums break-words">
            {t('command.bases.govLine2', {
              aids: reportAids.toLocaleString(locale),
              aidCr: reportAidCr.toLocaleString(locale),
              remaining: aidRemainingCr.toLocaleString(locale),
            })}
          </p>
          <p data-testid="command-gov-line3" className="font-mono-nums break-words">
            {t('command.bases.govLine3', {
              count: askingCount.toLocaleString(locale),
              askCr: askingTotalCr.toLocaleString(locale),
            })}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5 min-w-0">
          <button
            type="button"
            data-testid="command-gov-filter-waiting"
            aria-pressed={govFilter === 'waiting'}
            onClick={() => toggleGovFilter('waiting')}
            className={`min-h-[44px] px-2.5 py-1.5 rounded border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-w-0 ${
              govFilter === 'waiting'
                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                : 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-amber-500/60'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t('command.bases.govFilterWaiting', { count: waitingCount })}
              {govFilter === 'waiting'
                ? ` (${t('command.bases.govFilterActive')})`
                : ''}
            </span>
          </button>

          <button
            type="button"
            data-testid="command-gov-filter-emergency"
            aria-pressed={govFilter === 'emergency'}
            onClick={() => toggleGovFilter('emergency')}
            className={`min-h-[44px] px-2.5 py-1.5 rounded border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-w-0 ${
              govFilter === 'emergency'
                ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                : 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-rose-500/60'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t('command.bases.govFilterEmergency', { count: emergencyCount })}
              {govFilter === 'emergency'
                ? ` (${t('command.bases.govFilterActive')})`
                : ''}
            </span>
          </button>
        </div>
      </section>

      {aidConfirmMsg && (
        <div
          data-testid="command-bases-aid-confirm"
          className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs sm:text-sm text-emerald-200 flex items-center justify-between gap-2"
        >
          <span>{aidConfirmMsg}</span>
          <button
            type="button"
            onClick={() => setAidConfirmMsg(null)}
            aria-label={t('command.dialog.close')}
            className="text-xs text-emerald-300/80 hover:text-emerald-100 px-1.5 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {filteredRows.length === 0 ? (
        <div
          data-testid="command-bases-filter-empty"
          className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-400"
        >
          {t('command.bases.govFilterEmpty')}
        </div>
      ) : (
        <>
          {/* Wide desktop table (>= 1800px) */}
          <div className="hidden min-[1800px]:block overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/75">
            <table
              data-testid="command-bases-table"
              className="w-full text-left border-collapse text-xs sm:text-sm"
            >
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3 font-medium">
                    {t('command.bases.colBase')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                    {t('command.bases.colTier')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                    {t('command.bases.colPop')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                    {t('command.bases.colSecurity')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                    {t('command.bases.colBuff')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                    {t('command.bases.colFund')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                    {t('command.bases.colMonthlyIncome')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                    {t('command.bases.colGarrison')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                    {t('command.bases.colSupply')}
                  </th>
                  <th className="py-2.5 px-2.5 font-medium">
                    {t('command.bases.colManagers')}
                  </th>
                  <th className="py-2.5 px-3 font-medium">
                    {t('command.bases.colBuilding')}
                  </th>
                  {economyEnabled && (
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">
                      {t('command.bases.colAction')}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const isBuffExpanded =
                    expandedBuffSectorId === row.sectorId && row.buffs.length > 0;
                  const policyLabel = t(
                    `govPolicy.name.${row.govLine.policy}` as TranslationKey
                  );
                  return (
                    <Fragment key={row.sectorId}>
                      <tr
                        data-testid={`command-base-row-${row.sectorId}`}
                        className="border-b border-slate-800/60 last:border-b-0 hover:bg-slate-800/30"
                      >
                        <td className="py-2 px-3 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <BaseLinkChip sectorId={row.sectorId} label={row.name} />
                            <PolicyBadge policy={row.govLine.policy} label={policyLabel} />
                          </div>
                          {renderStatusChips(row)}
                          <TakeoverStatusLine
                            sectorId={row.sectorId}
                            showButton={true}
                            className="mt-1.5 max-w-[260px]"
                            testId={`command-base-takeover-${row.sectorId}`}
                          />
                        </td>
                        <td className="py-2 px-2.5 align-middle font-mono-nums text-amber-300 whitespace-nowrap">
                          ★ {row.tier}
                        </td>
                        <td
                          data-testid={`command-base-pop-${row.sectorId}`}
                          title={row.lastPopMonthTooltip}
                          className="py-2 px-2.5 align-middle whitespace-nowrap"
                        >
                          <div className="font-mono-nums text-xs text-slate-200">
                            {row.pop.toLocaleString(locale)} /{' '}
                            {row.popCap.toLocaleString(locale)} ({row.popPct}%)
                          </div>
                          <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              data-testid={`command-base-pop-bar-${row.sectorId}`}
                              className={`h-full ${row.popBarClass}`}
                              style={{ width: `${row.popPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2.5 align-middle whitespace-nowrap">
                          <span
                            style={{
                              borderColor: row.bandColor,
                              color: row.bandColor,
                            }}
                            className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-950/70 text-xs font-medium font-mono-nums"
                          >
                            {row.bandLabel} ({row.score})
                          </span>
                        </td>
                        <td
                          data-testid={`command-base-buff-${row.sectorId}`}
                          className="py-2 px-2.5 align-middle"
                        >
                          {row.buffs.length === 0 ? (
                            <span className="text-slate-500">—</span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1 min-w-[140px] max-w-[260px]">
                              {row.buffs.slice(0, 3).map((b) => (
                                <BaseBuffChip
                                  key={b.id}
                                  row={b}
                                  onClick={() => toggleBuffRow(row.sectorId)}
                                  testId={`command-base-buff-chip-${row.sectorId}-${b.id}`}
                                />
                              ))}
                              {row.buffs.length > 3 && (
                                <button
                                  type="button"
                                  data-testid={`command-base-buff-more-${row.sectorId}`}
                                  aria-label={t('command.bases.buffMoreAria', {
                                    count: row.buffs.length,
                                  })}
                                  onClick={() => toggleBuffRow(row.sectorId)}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700/80 bg-slate-950/80 text-slate-200 text-[11px] font-medium hover:border-slate-500 cursor-pointer"
                                >
                                  +{row.buffs.length - 3}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td
                          data-testid={`command-base-fund-${row.sectorId}`}
                          className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap"
                        >
                          <div>
                            {t('command.bases.fundCrWp', {
                              cr: row.fund.toLocaleString(locale),
                              wp: row.fundWp.toLocaleString(locale),
                            })}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {renderGovLine2Text(row)}
                          </div>
                        </td>
                        <td
                          data-testid={`command-base-income-${row.sectorId}`}
                          className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap"
                        >
                          {t('command.bases.incomeCrWp', {
                            cr: row.monthlyCr.toLocaleString(locale),
                            wp: row.monthlyWp.toLocaleString(locale),
                          })}
                        </td>
                        <td className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap">
                          {row.garrisonReady}/{row.garrisonCap}
                        </td>
                        <td className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap">
                          {row.supply}%
                        </td>
                        <td className="py-2 px-2.5 align-middle text-slate-200">
                          {row.managersText}
                        </td>
                        <td className="py-2 px-3 align-middle text-slate-300">
                          {row.buildingText}
                        </td>
                        {economyEnabled && (
                          <td className="py-2 px-3 align-middle text-right whitespace-nowrap">
                            <button data-tone="move"
                              type="button"
                              data-testid={`command-base-aid-btn-${row.sectorId}`}
                              onClick={() => setAidSectorId(row.sectorId)}
                              className={aidButtonClass(row.danger, false)}
                            ><BtnIcon n="move" gap />
                              {t('command.bases.aidBtn')}
                            </button>
                          </td>
                        )}
                      </tr>
                      {isBuffExpanded && (
                        <tr
                          data-testid={`command-base-buff-detail-${row.sectorId}`}
                          className="border-b border-slate-800/60 bg-slate-950/60"
                        >
                          <td
                            colSpan={economyEnabled ? 12 : 11}
                            className="py-2.5 px-3"
                          >
                            <BaseBuffList
                              rows={row.buffs}
                              showReason={true}
                              compact
                              testId={`command-base-buff-list-${row.sectorId}`}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ITEM 8: Compact card list below 1800px (2 cols >= 1024px), zero sideways scroll */}
          <div
            data-testid="command-bases-cards"
            className="min-[1800px]:hidden grid grid-cols-1 lg:grid-cols-2 gap-2 min-w-0"
          >
            {filteredRows.map((row) => {
              const isExpanded = expandedDetailSectorId === row.sectorId;
              const policyLabel = t(
                `govPolicy.name.${row.govLine.policy}` as TranslationKey
              );
              const waitReasonText = renderWaitReasonText(row.govLine.waitReason);
              return (
                <article
                  key={row.sectorId}
                  data-testid={`command-base-card-${row.sectorId}`}
                  className="rounded-lg border border-slate-800 bg-slate-900/80 min-w-0 overflow-hidden"
                >
                  <div className="flex items-stretch min-w-0">
                    <button
                      type="button"
                      data-testid={`command-base-compact-open-${row.sectorId}`}
                      aria-label={t('command.bases.govOpenBaseAria', {
                        name: row.name,
                      })}
                      onClick={() => setOpenInfoSectorId(row.sectorId)}
                      className="flex-1 min-w-0 min-h-[44px] py-2 pl-3 pr-2 text-left flex flex-col justify-center gap-0.5 cursor-pointer hover:bg-slate-800/40 transition-colors"
                    >
                      <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0">
                        <span className="inline-flex items-center gap-1.5 min-w-0 text-xs font-semibold text-slate-100">
                          <span className="underline decoration-slate-500 underline-offset-2 truncate">
                            {row.name}
                          </span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="font-mono-nums text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0">
                            ★ {row.tier}
                          </span>
                        </span>
                        <span className="inline-flex flex-wrap items-center gap-1.5 shrink-0">
                          <PolicyBadge
                            policy={row.govLine.policy}
                            label={policyLabel}
                          />
                          <span
                            style={{
                              borderColor: row.bandColor,
                              color: row.bandColor,
                            }}
                            className="inline-flex items-center px-1.5 py-0.5 rounded border bg-slate-950/70 text-[10px] font-medium font-mono-nums whitespace-nowrap"
                          >
                            {row.bandLabel} ({row.score})
                          </span>
                        </span>
                      </span>
                      <span
                        data-testid={`command-base-card-line2-${row.sectorId}`}
                        className="font-mono-nums text-[11px] text-slate-300 break-words block"
                      >
                        {t('command.bases.fundCrWp', {
                          cr: row.fund.toLocaleString(locale),
                          wp: row.fundWp.toLocaleString(locale),
                        })}{' '}
                        ·{' '}
                        {t('command.bases.incomeCrWp', {
                          cr: row.monthlyCr.toLocaleString(locale),
                          wp: row.monthlyWp.toLocaleString(locale),
                        })}{' '}
                        · {row.garrisonReady}/{row.garrisonCap}
                      </span>
                      <span
                        data-testid={`command-base-card-line3-${row.sectorId}`}
                        className="text-[11px] text-slate-400 break-words block"
                      >
                        {t('command.bases.colBuilding')}: {row.buildingText}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid={`command-base-card-toggle-${row.sectorId}`}
                      aria-expanded={isExpanded}
                      aria-label={t('command.bases.govToggleDetailAria', {
                        name: row.name,
                      })}
                      onClick={() => toggleDetailRow(row.sectorId)}
                      className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center border-l border-slate-800/80 text-slate-300 hover:bg-slate-800/50 cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      data-testid={`command-base-card-detail-${row.sectorId}`}
                      className="border-t border-slate-800/80 bg-slate-950/50 px-3 py-2.5 flex flex-col gap-2 text-xs min-w-0"
                    >
                      {renderStatusChips(row)}
                      <TakeoverStatusLine
                        sectorId={row.sectorId}
                        showButton={true}
                        testId={`command-base-card-takeover-${row.sectorId}`}
                      />

                      <div className="space-y-1 text-slate-200 min-w-0">
                        <div className="break-words">
                          <span className="text-slate-400">
                            {t('command.bases.colBuilding')}:{' '}
                          </span>
                          <span>{row.buildingText}</span>
                        </div>
                        {row.govLine.nextName && (
                          <div className="break-words">
                            {t('command.bases.govNextBuild', {
                              name: row.govLine.nextName,
                            })}
                          </div>
                        )}
                        {row.isEmergency && row.emergencyReason && (
                          <div className="break-words text-rose-200">
                            {t('command.bases.govEmergencyReason', {
                              reason: t(
                                `govPolicy.reason.${row.emergencyReason}` as TranslationKey
                              ),
                            })}
                          </div>
                        )}
                        {waitReasonText && (
                          <div className="break-words text-amber-200">
                            {t('command.bases.govWaitReason', {
                              reason: waitReasonText,
                            })}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-800/70">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-slate-400">
                            {t('command.bases.colTier')}
                          </div>
                          <div className="font-mono-nums text-amber-300">
                            ★ {row.tier}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-slate-400">
                            {t('command.bases.colGarrison')}
                          </div>
                          <div className="font-mono-nums text-slate-100">
                            {row.garrisonReady}/{row.garrisonCap}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-slate-400">
                            {t('command.bases.colSupply')}
                          </div>
                          <div className="font-mono-nums text-slate-100">
                            {row.supply}%
                          </div>
                        </div>
                      </div>

                      <div
                        data-testid={`command-base-card-pop-${row.sectorId}`}
                        title={row.lastPopMonthTooltip}
                        className="min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            {t('command.bases.colPop')}
                          </span>
                          <span className="font-mono-nums text-slate-100">
                            {row.pop.toLocaleString(locale)} /{' '}
                            {row.popCap.toLocaleString(locale)} ({row.popPct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            data-testid={`command-base-card-pop-bar-${row.sectorId}`}
                            className={`h-full ${row.popBarClass}`}
                            style={{ width: `${row.popPct}%` }}
                          />
                        </div>
                      </div>

                      <div
                        data-testid={`command-base-card-income-${row.sectorId}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-400">
                          {t('command.bases.colMonthlyIncome')}
                        </span>
                        <span className="font-mono-nums text-slate-100">
                          {t('command.bases.incomeCrWp', {
                            cr: row.monthlyCr.toLocaleString(locale),
                            wp: row.monthlyWp.toLocaleString(locale),
                          })}
                        </span>
                      </div>

                      <div className="break-words text-slate-200">
                        <span className="text-slate-400">
                          {t('command.bases.colManagers')}:{' '}
                        </span>
                        <span>{row.managersText}</span>
                      </div>

                      {row.buffs.length > 0 && (
                        <div
                          data-testid={`command-base-card-buffs-${row.sectorId}`}
                          className="flex flex-wrap items-center gap-1 min-w-0"
                        >
                          <span className="text-slate-400 mr-0.5">
                            {t('command.bases.buffLinePrefix')}
                          </span>
                          {row.buffs.slice(0, 3).map((b) => (
                            <BaseBuffChip
                              key={b.id}
                              row={b}
                              onClick={() => toggleBuffRow(row.sectorId)}
                              testId={`command-base-card-buff-chip-${row.sectorId}-${b.id}`}
                            />
                          ))}
                          {row.buffs.length > 3 && (
                            <button
                              type="button"
                              data-testid={`command-base-card-buff-more-${row.sectorId}`}
                              aria-label={t('command.bases.buffMoreAria', {
                                count: row.buffs.length,
                              })}
                              onClick={() => toggleBuffRow(row.sectorId)}
                              className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700/80 bg-slate-950/80 text-slate-200 text-[11px] font-medium hover:border-slate-500 cursor-pointer"
                            >
                              +{row.buffs.length - 3}
                            </button>
                          )}
                        </div>
                      )}

                      {expandedBuffSectorId === row.sectorId &&
                        row.buffs.length > 0 && (
                          <div
                            data-testid={`command-base-card-buff-detail-${row.sectorId}`}
                            className="pt-1 min-w-0"
                          >
                            <BaseBuffList
                              rows={row.buffs}
                              showReason={true}
                              compact
                              testId={`command-base-card-buff-list-${row.sectorId}`}
                            />
                          </div>
                        )}

                      {economyEnabled && (
                        <div className="pt-1 border-t border-slate-800/70">
                          <button data-tone="move"
                            type="button"
                            data-testid={`command-base-aid-card-btn-${row.sectorId}`}
                            onClick={() => setAidSectorId(row.sectorId)}
                            className={aidButtonClass(row.danger, true)}
                          ><BtnIcon n="move" gap />
                            {t('command.bases.aidBtn')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {openInfoSectorId && (
        <BaseInfoDialog
          sectorId={openInfoSectorId}
          onClose={() => setOpenInfoSectorId(null)}
        />
      )}

      {aidSectorId && (
        <BaseAidDialog
          sectorId={aidSectorId}
          onClose={() => setAidSectorId(null)}
          onSuccess={(msg) => setAidConfirmMsg(msg)}
        />
      )}
      <TradeRoutesCommandBlock />
    </div>
  );
}
