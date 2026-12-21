import { Fragment, useState } from 'react';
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
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseEffectivePopCap } from '../../engine/capitalScale';
import { getBaseSiege } from '../../engine/baseSiege';
import { getSectorFaction } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { formatWorldMonthYear } from '../../utils/worldDateFormat';
import { BaseBuffChip, BaseBuffList } from '../base/BaseBuffList';
import { TakeoverStatusLine } from '../base/TakeoverStatusLine';
import { BaseAidDialog } from './BaseAidDialog';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';

export function CommandBasesTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const [aidSectorId, setAidSectorId] = useState<string | null>(null);
  const [aidConfirmMsg, setAidConfirmMsg] = useState<string | null>(null);
  const [expandedBuffSectorId, setExpandedBuffSectorId] = useState<string | null>(
    null
  );
  const toggleBuffRow = (sectorId: string) => {
    setExpandedBuffSectorId((prev) => (prev === sectorId ? null : sectorId));
  };

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const showManagers = nationCfg.switches.managers;
  const economyEnabled = lifeCfg.switches.economy;
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);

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

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/75">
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
            {rows.map((row) => {
              const isBuffExpanded =
                expandedBuffSectorId === row.sectorId && row.buffs.length > 0;
              return (
                <Fragment key={row.sectorId}>
                  <tr
                    data-testid={`command-base-row-${row.sectorId}`}
                    className="border-b border-slate-800/60 last:border-b-0 hover:bg-slate-800/30"
                  >
                    <td className="py-2 px-3 align-middle">
                      <BaseLinkChip sectorId={row.sectorId} label={row.name} />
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
                      {t('command.bases.fundCrWp', {
                        cr: row.fund.toLocaleString(locale),
                        wp: row.fundWp.toLocaleString(locale),
                      })}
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
                        <button
                          type="button"
                          data-testid={`command-base-aid-btn-${row.sectorId}`}
                          onClick={() => setAidSectorId(row.sectorId)}
                          className={aidButtonClass(row.danger, false)}
                        >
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

      {/* Phone cards (< 768px): page scroll, no nested scroll box */}
      <div
        data-testid="command-bases-cards"
        className="md:hidden flex flex-col gap-3 min-w-0"
      >
        {rows.map((row) => (
          <article
            key={row.sectorId}
            data-testid={`command-base-card-${row.sectorId}`}
            className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 flex flex-col gap-2 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <BaseLinkChip sectorId={row.sectorId} label={row.name} />
                {renderStatusChips(row)}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-nums text-xs font-semibold text-amber-300">
                  ★ {row.tier}
                </span>
                <span
                  style={{
                    borderColor: row.bandColor,
                    color: row.bandColor,
                  }}
                  className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-950/70 text-[11px] font-medium font-mono-nums"
                >
                  {row.bandLabel} ({row.score})
                </span>
              </div>
            </div>

            <TakeoverStatusLine
              sectorId={row.sectorId}
              showButton={true}
              testId={`command-base-card-takeover-${row.sectorId}`}
            />

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-slate-400">
                  {t('command.bases.colFund')}
                </div>
                <div className="font-mono-nums text-slate-100 break-words">
                  {t('command.bases.fundCrWp', {
                    cr: row.fund.toLocaleString(locale),
                    wp: row.fundWp.toLocaleString(locale),
                  })}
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

            <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/70 text-xs min-w-0">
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
            </div>

            <div className="flex flex-col gap-1 pt-1 border-t border-slate-800/70 text-xs text-slate-200 min-w-0">
              <div className="break-words">
                <span className="text-slate-400">
                  {t('command.bases.colManagers')}:{' '}
                </span>
                <span>{row.managersText}</span>
              </div>
              <div className="break-words">
                <span className="text-slate-400">
                  {t('command.bases.colBuilding')}:{' '}
                </span>
                <span>{row.buildingText}</span>
              </div>
              <div
                data-testid={`command-base-card-buffs-${row.sectorId}`}
                className="flex flex-wrap items-center gap-1 min-w-0"
              >
                <span className="text-slate-400 mr-0.5">
                  {t('command.bases.buffLinePrefix')}
                </span>
                {row.buffs.length === 0 ? (
                  <span className="text-slate-500">—</span>
                ) : (
                  <>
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
                  </>
                )}
              </div>
              {expandedBuffSectorId === row.sectorId && row.buffs.length > 0 && (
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
            </div>

            {economyEnabled && (
              <div className="pt-1 border-t border-slate-800/70">
                <button
                  type="button"
                  data-testid={`command-base-aid-card-btn-${row.sectorId}`}
                  onClick={() => setAidSectorId(row.sectorId)}
                  className={aidButtonClass(row.danger, true)}
                >
                  {t('command.bases.aidBtn')}
                </button>
              </div>
            )}
          </article>
        ))}
      </div>

      {aidSectorId && (
        <BaseAidDialog
          sectorId={aidSectorId}
          onClose={() => setAidSectorId(null)}
          onSuccess={(msg) => setAidConfirmMsg(msg)}
        />
      )}
    </div>
  );
}
