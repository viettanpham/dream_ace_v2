import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import {
  formatAdmiralDisplayName,
  resolveFleetAdmiral,
} from '../../engine/admirals';
import {
  getEligibleFleetsForSector,
  getFleetView,
} from '../../engine/fleets';
import {
  FORCE_COMMIT_COLUMNS,
  FORCE_COMMIT_GROUPS,
  getEffectiveCivilForceCommitRow,
  getEffectiveForceCommitPct,
  getReservedBaseGearCount,
  rescaleForceCommitRow,
  sanitizeForceCommitConfig,
  sumForceCommitRow,
} from '../../engine/forceCommit';
import { getBaseFreelancers } from '../../engine/civilForce';
import {
  allocateSparesAcrossGroups,
  getGroupReadiness,
} from '../../engine/gearRecovery';
import { getBaseReinforcementsView } from '../../engine/baseReinforce';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  Fleet,
  ForceCommitColumnId,
  ForceCommitGroupId,
  ForceCommitLayerSource,
  ForceCommitRow,
  ForceCommitRowId,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { MissionPctDialog } from '../command/CommandFleetDialogs';
import { BaseForcesTab } from './BaseForcesTab';

export interface ForcesPoolSummary {
  ready: number;
  mission: number;
  repairing: number;
  spare: number;
  byGroup: Record<ForceCommitGroupId, ReturnType<typeof getGroupReadiness>>;
}

export function computeForcesPoolSummary(
  sector: SectorDefinition,
  life: BaseLifeState,
  currentWorldDay: number,
  adminConfig: AdminConfig
): ForcesPoolSummary {
  const spareAlloc = allocateSparesAcrossGroups(sector, life, currentWorldDay, {
    baseLifeCfg: adminConfig.baseLife,
    baseTypesCfg: adminConfig.baseTypes,
    gearRecoveryCfg: adminConfig.gearRecovery,
  });

  const local = getGroupReadiness(life.localSquad, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.local,
  });
  const garrison = getGroupReadiness(life.garrison, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.garrison,
  });
  const orbital = getGroupReadiness(life.support, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.orbital,
  });
  const patrol = getGroupReadiness(life.patrolSquad, {
    currentDay: currentWorldDay,
    spareFlying: spareAlloc.spareFlyingByGroup.patrol,
  });

  const ready = local.ready + garrison.ready + orbital.ready + patrol.ready;
  const repairing =
    local.repairing +
    local.resting +
    garrison.repairing +
    garrison.resting +
    orbital.repairing +
    orbital.resting +
    patrol.repairing +
    patrol.resting;
  const mission = FORCE_COMMIT_GROUPS.reduce(
    (sum, g) => sum + getReservedBaseGearCount(life, g),
    0
  );
  const spare = Math.max(0, spareAlloc.freeSlots);

  return {
    ready,
    mission,
    repairing,
    spare,
    byGroup: {
      local,
      garrison,
      orbital,
      patrol,
    },
  };
}

function mapLayerLabel(
  layer: ForceCommitLayerSource | 'fleet',
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  return t(`baseScreen.v2.forces.layer.${layer}` as TranslationKey);
}

function buildInitialDraftRows(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig: AdminConfig
): Record<ForceCommitGroupId, ForceCommitRow> {
  const out = {} as Record<ForceCommitGroupId, ForceCommitRow>;
  for (const rowId of FORCE_COMMIT_GROUPS) {
    out[rowId] = {
      defend: getEffectiveForceCommitPct(
        pilot,
        sectorId,
        rowId,
        'defend',
        adminConfig.forceCommit,
        adminConfig.nation
      ).pct,
      assault: getEffectiveForceCommitPct(
        pilot,
        sectorId,
        rowId,
        'assault',
        adminConfig.forceCommit,
        adminConfig.nation
      ).pct,
      patrol: getEffectiveForceCommitPct(
        pilot,
        sectorId,
        rowId,
        'patrol',
        adminConfig.forceCommit,
        adminConfig.nation
      ).pct,
      pirate: getEffectiveForceCommitPct(
        pilot,
        sectorId,
        rowId,
        'pirate',
        adminConfig.forceCommit,
        adminConfig.nation
      ).pct,
    };
  }
  return out;
}

export interface BaseForcesSectionProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}

export function BaseForcesSection({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseForcesSectionProps) {
  const { lang, t } = useI18n();
  const setBaseForceCommitRows = useGameStore((s) => s.setBaseForceCommitRows);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draftRows, setDraftRows] = useState<
    Record<ForceCommitGroupId, ForceCommitRow>
  >(() => buildInitialDraftRows(pilot, sector.id, adminConfig));
  const [editingFleet, setEditingFleet] = useState<Fleet | null>(null);

  const currentWorldDay = Math.max(
    0,
    Math.floor(pilot.worldClock?.worldDay ?? 0)
  );
  const fcCfg = sanitizeForceCommitConfig(adminConfig.forceCommit);
  const rowBudget = fcCfg.rowBudget;
  const civilCommit = getEffectiveCivilForceCommitRow(
    pilot,
    sector.id,
    adminConfig.forceCommit
  );
  const civilReady = getBaseFreelancers(life).contracted;

  const poolSummary = useMemo(
    () => computeForcesPoolSummary(sector, life, currentWorldDay, adminConfig),
    [sector, life, currentWorldDay, adminConfig]
  );

  const postedFleets = useMemo(() => {
    const eligible = getEligibleFleetsForSector(
      pilot,
      'ally',
      sector.id,
      adminConfig.fleets
    );
    const fleetViews = getFleetView(pilot, 'ally', adminConfig, lang);
    const viewById = new Map(fleetViews.map((v) => [v.id, v]));
    return eligible.map((fleet) => {
      const view = viewById.get(fleet.id);
      const adm = resolveFleetAdmiral(pilot, fleet, adminConfig.admirals);
      const admiralName = adm
        ? formatAdmiralDisplayName(adm, lang)
        : t('baseScreen.v2.forces.noAdmiral');
      const roleLabel = t(`command.fleet.role.${fleet.role}` as TranslationKey);
      const flagshipLabel = view?.flagshipName ?? fleet.flagship;
      const count = view?.ready ?? Math.max(0, Math.floor(fleet.pool.ready));
      return {
        fleet,
        count,
        admiralName,
        roleLabel,
        flagshipLabel,
      };
    });
  }, [pilot, sector.id, adminConfig, lang, t]);

  const poolSegments = [
    {
      id: 'ready',
      count: poolSummary.ready,
      label: t('baseScreen.v2.forces.pool.ready', { n: poolSummary.ready }),
      barClass: 'bg-emerald-500/80',
      chipClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    },
    {
      id: 'mission',
      count: poolSummary.mission,
      label: t('baseScreen.v2.forces.pool.mission', { n: poolSummary.mission }),
      barClass: 'bg-sky-500/80',
      chipClass: 'border-sky-500/40 bg-sky-500/10 text-sky-200',
    },
    {
      id: 'repairing',
      count: poolSummary.repairing,
      label: t('baseScreen.v2.forces.pool.repairing', {
        n: poolSummary.repairing,
      }),
      barClass: 'bg-amber-500/80',
      chipClass: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    },
    {
      id: 'spare',
      count: poolSummary.spare,
      label: t('baseScreen.v2.forces.pool.spare', { n: poolSummary.spare }),
      barClass: 'bg-slate-500/80',
      chipClass: 'border-slate-600 bg-slate-800/80 text-slate-200',
    },
  ] as const;

  const poolTotal = Math.max(
    1,
    poolSegments.reduce((s, seg) => s + seg.count, 0)
  );

  const hasBaseRowsOverride = Boolean(
    baseState.forceCommit?.rows &&
      Object.keys(baseState.forceCommit.rows).length > 0
  );

  const handleOpenEditor = () => {
    setDraftRows(buildInitialDraftRows(pilot, sector.id, adminConfig));
    setEditorOpen((prev) => !prev);
  };

  const handleSaveEditor = () => {
    const nextRows: Partial<Record<ForceCommitRowId, ForceCommitRow>> = {};
    for (const rowId of FORCE_COMMIT_GROUPS) {
      const row = draftRows[rowId];
      const currentSum = sumForceCommitRow(row);
      nextRows[rowId] =
        currentSum === rowBudget ? { ...row } : rescaleForceCommitRow(row, rowBudget);
    }
    setBaseForceCommitRows(sector.id, nextRows);
    setEditorOpen(false);
  };

  const handleResetDefault = () => {
    setBaseForceCommitRows(sector.id, null);
    setEditorOpen(false);
  };

  const computeCellCount = (ready: number, pct: number): number => {
    if (ready <= 0 || pct <= 0) return 0;
    return Math.min(ready, Math.ceil((pct / 100) * ready));
  };

  return (
    <div data-testid="base-forces-section" className="space-y-4 min-w-0">
      {/* 1. Pool bar with labelled segments */}
      <div
        data-testid="forces-pool-bar"
        className="rounded-lg border border-slate-800 bg-[#090E18] p-3 space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {t('baseScreen.v2.forces.poolBarTitle')}
          </h3>
        </div>

        <div className="h-3 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex">
          {poolSegments.map((seg) =>
            seg.count > 0 ? (
              <div
                key={seg.id}
                data-testid={`forces-pool-segment-${seg.id}`}
                className={`h-full ${seg.barClass} transition-all`}
                style={{ width: `${(seg.count / poolTotal) * 100}%` }}
              />
            ) : null
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {poolSegments.map((seg) => (
            <span
              key={seg.id}
              data-testid={`forces-pool-label-${seg.id}`}
              className={`inline-flex items-center px-2.5 py-1 rounded border text-xs font-mono-nums font-medium ${seg.chipClass}`}
            >
              {seg.label}
            </span>
          ))}
        </div>

        {(() => {
          const rfView = getBaseReinforcementsView(pilot, sector.id);
          if (rfView.incomingTotal === 0 && rfView.stationedTotal === 0) {
            return null;
          }
          const worldDayNow = Math.max(
            0,
            Math.floor(pilot.worldClock?.worldDay ?? 0)
          );
          return (
            <div
              data-testid="base-reinforce-status-line"
              className="pt-2 border-t border-slate-800/80 space-y-1 text-xs min-w-0"
            >
              <div className="font-medium text-cyan-200 break-words">
                {t('baseReinforce.baseLine', {
                  incoming: rfView.incomingTotal,
                  stationed: rfView.stationedTotal,
                })}
              </div>
              <div className="flex flex-wrap gap-1.5 min-w-0">
                {rfView.stationed.map((lot) => {
                  const senderName =
                    lot.sourceKind === 'fleet' && lot.sourceFleetName
                      ? lot.sourceFleetName
                      : getSectorName(lang, lot.fromSectorId);
                  const daysLeft = Math.max(0, lot.departDay - worldDayNow);
                  return (
                    <span
                      key={lot.id}
                      className="inline-flex items-center px-2 py-0.5 rounded border border-emerald-700/60 bg-emerald-950/40 text-emerald-200 text-[11px] font-mono-nums"
                    >
                      {t('baseReinforce.stationedChip', {
                        sender: senderName,
                        count: lot.count,
                        days: daysLeft,
                      })}
                    </span>
                  );
                })}
                {rfView.incoming.map((lot) => {
                  const senderName =
                    lot.sourceKind === 'fleet' && lot.sourceFleetName
                      ? lot.sourceFleetName
                      : getSectorName(lang, lot.fromSectorId);
                  const etaDays = Math.max(1, lot.arriveDay - worldDayNow);
                  return (
                    <span
                      key={lot.id}
                      className="inline-flex items-center px-2 py-0.5 rounded border border-amber-700/60 bg-amber-950/40 text-amber-200 text-[11px] font-mono-nums"
                    >
                      {t('baseReinforce.incomingChip', {
                        sender: senderName,
                        count: lot.count,
                        days: etaDays,
                      })}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2. Force Commit Table + Base-Layer Editor */}
      <div
        data-testid="forces-commit-section"
        className="rounded-lg border border-slate-800 bg-[#090E18] p-3 sm:p-4 space-y-3 min-w-0"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
          <div className="space-y-0.5 min-w-0">
            <h3 className="text-sm font-bold text-slate-100">
              {t('baseScreen.v2.forces.commitTitle')}
            </h3>
            <p
              data-testid="forces-priority-rule"
              className="text-xs text-slate-400 break-words"
            >
              {t('baseScreen.v2.forces.priorityRule')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button data-tone="edit"
              type="button"
              data-testid="forces-edit-base-btn"
              onClick={handleOpenEditor}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-100 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="edit" gap />
              {t('baseScreen.v2.forces.editBaseBtn')}
            </button>
            <button data-tone="edit"
              type="button"
              data-testid="forces-reset-default-btn"
              disabled={!hasBaseRowsOverride}
              onClick={handleResetDefault}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="edit" gap />
              {t('baseScreen.v2.forces.resetDefaultBtn')}
            </button>
          </div>
        </div>

        {/* Base-layer Editor */}
        {editorOpen && (
          <div
            data-testid="forces-base-editor"
            className="rounded-lg border border-teal-500/40 bg-[#0D1320] p-3 space-y-3 min-w-0"
          >
            <h4 className="text-xs font-bold text-teal-200">
              {t('baseScreen.v2.forces.editorTitle')}
            </h4>
            <div className="space-y-2.5 min-w-0">
              {FORCE_COMMIT_GROUPS.map((groupId) => {
                const row = draftRows[groupId];
                const rowSum = sumForceCommitRow(row);
                return (
                  <div
                    key={groupId}
                    data-testid={`forces-editor-row-${groupId}`}
                    className="rounded border border-slate-800 bg-slate-950/70 p-2.5 space-y-2 min-w-0"
                  >
                    <p className="text-xs font-semibold text-slate-100">
                      {t(`baseScreen.v2.forces.rowGroup.${groupId}` as TranslationKey, {
                        n: poolSummary.byGroup[groupId].ready,
                      })}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {FORCE_COMMIT_COLUMNS.map((colId) => (
                        <label key={colId} className="space-y-1 min-w-0">
                          <span className="text-[11px] text-slate-300 block truncate">
                            {t(`baseScreen.v2.forces.col.${colId}` as TranslationKey)} (%)
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            data-testid={`forces-base-editor-input-${groupId}-${colId}`}
                            value={row[colId]}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              const nextVal = Number.isFinite(raw)
                                ? Math.max(0, Math.min(100, Math.round(raw)))
                                : 0;
                              setDraftRows((prev) => ({
                                ...prev,
                                [groupId]: {
                                  ...prev[groupId],
                                  [colId]: nextVal,
                                },
                              }));
                            }}
                            className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-slate-100 text-xs font-mono-nums"
                          />
                        </label>
                      ))}
                    </div>
                    <p
                      data-testid={`forces-base-editor-budget-${groupId}`}
                      className={`text-[11px] font-mono-nums break-words ${
                        rowSum === rowBudget ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {t('baseScreen.v2.forces.editorBudgetNote', {
                        sum: rowSum,
                        budget: rowBudget,
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button data-tone="quiet"
                type="button"
                data-testid="forces-base-editor-cancel"
                onClick={() => setEditorOpen(false)}
                className="min-h-[44px] sm:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('baseScreen.v2.forces.editorCancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="forces-base-editor-save"
                onClick={handleSaveEditor}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded border border-teal-400/70 bg-teal-500/20 hover:bg-teal-500/30 text-teal-100 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('baseScreen.v2.forces.editorSave')}
              </button>
            </div>
          </div>
        )}

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table
            data-testid="forces-commit-table"
            className="w-full text-left border-collapse text-xs"
          >
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-semibold">
                  {t('baseScreen.v2.forces.col.group')}
                </th>
                {FORCE_COMMIT_COLUMNS.map((colId) => (
                  <th key={colId} className="py-2 px-2 font-semibold">
                    {t(`baseScreen.v2.forces.col.${colId}` as TranslationKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {FORCE_COMMIT_GROUPS.map((groupId) => {
                const ready = poolSummary.byGroup[groupId].ready;
                return (
                  <tr key={groupId} data-testid={`forces-commit-row-${groupId}`}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-100">
                      {t(`baseScreen.v2.forces.rowGroup.${groupId}` as TranslationKey, {
                        n: ready,
                      })}
                    </td>
                    {FORCE_COMMIT_COLUMNS.map((colId) => {
                      const eff = getEffectiveForceCommitPct(
                        pilot,
                        sector.id,
                        groupId,
                        colId,
                        adminConfig.forceCommit,
                        adminConfig.nation
                      );
                      const count = computeCellCount(ready, eff.pct);
                      return (
                        <td
                          key={colId}
                          data-testid={`forces-commit-cell-${groupId}-${colId}`}
                          className="py-2.5 px-2 font-mono-nums"
                        >
                          <div className="font-semibold text-slate-100">
                            {t('baseScreen.v2.forces.cellValue', {
                              pct: eff.pct,
                              count,
                            })}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {t('baseScreen.v2.forces.theoLabel', {
                              layer: mapLayerLabel(eff.layer, t),
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {/* D4: Civil force row (own budget 300%, max 90% per cell) */}
              <tr data-testid="forces-commit-row-civil">
                <td className="py-2.5 pr-3">
                  <div className="font-semibold text-emerald-200">
                    {t('civilForce.commitRowLabel')} ({civilReady})
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {t('civilForce.commitTotalShort', {
                      budget: civilCommit.budget,
                    })}
                  </div>
                </td>
                {FORCE_COMMIT_COLUMNS.map((colId) => {
                  const pct = civilCommit.row[colId] ?? 0;
                  const count = computeCellCount(civilReady, pct);
                  return (
                    <td
                      key={colId}
                      data-testid={`forces-commit-cell-civil-${colId}`}
                      className="py-2.5 px-2 font-mono-nums"
                    >
                      <div className="font-semibold text-slate-100">
                        {t('baseScreen.v2.forces.cellValue', { pct, count })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t('baseScreen.v2.forces.theoLabel', {
                          layer: mapLayerLabel(civilCommit.layer, t),
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {postedFleets.map(({ fleet, count, admiralName, roleLabel, flagshipLabel }) => (
                <tr
                  key={fleet.id}
                  data-testid={`forces-commit-row-fleet-${fleet.id}`}
                >
                  <td className="py-2.5 pr-3 space-y-1">
                    <div className="font-semibold text-sky-200 break-words">
                      {t('baseScreen.v2.forces.fleetRowTitle', {
                        name: fleet.name,
                        count,
                        admiral: admiralName,
                        role: roleLabel,
                        flagship: flagshipLabel,
                      })}
                    </div>
                    <button data-tone="edit"
                      type="button"
                      data-testid={`forces-edit-fleet-pct-${fleet.id}`}
                      onClick={() => setEditingFleet(fleet)}
                      className="min-h-[32px] px-2.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-[11px] font-semibold cursor-pointer"
                    ><BtnIcon n="edit" gap />
                      {t('baseScreen.v2.forces.editFleetBtn')}
                    </button>
                  </td>
                  {FORCE_COMMIT_COLUMNS.map((colId) => {
                    const pct = fleet.missionPct[colId] ?? 0;
                    const c = computeCellCount(count, pct);
                    return (
                      <td
                        key={colId}
                        data-testid={`forces-commit-cell-fleet-${fleet.id}-${colId}`}
                        className="py-2.5 px-2 font-mono-nums"
                      >
                        <div className="font-semibold text-slate-100">
                          {t('baseScreen.v2.forces.cellValue', { pct, count: c })}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {t('baseScreen.v2.forces.theoLabel', {
                            layer: mapLayerLabel('fleet', t),
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Phone Cards (<md, fits 360px cleanly with zero horizontal overflow) */}
        <div
          data-testid="forces-commit-cards"
          className="md:hidden space-y-2.5 min-w-0"
        >
          {FORCE_COMMIT_GROUPS.map((groupId) => {
            const ready = poolSummary.byGroup[groupId].ready;
            return (
              <div
                key={groupId}
                data-testid={`forces-commit-card-${groupId}`}
                className="rounded border border-slate-800 bg-slate-950/75 p-2.5 space-y-2 min-w-0"
              >
                <div className="text-xs font-bold text-slate-100 break-words">
                  {t(`baseScreen.v2.forces.rowGroup.${groupId}` as TranslationKey, {
                    n: ready,
                  })}
                </div>
                <div className="grid grid-cols-2 gap-1.5 min-w-0">
                  {FORCE_COMMIT_COLUMNS.map((colId) => {
                    const eff = getEffectiveForceCommitPct(
                      pilot,
                      sector.id,
                      groupId,
                      colId,
                      adminConfig.forceCommit,
                      adminConfig.nation
                    );
                    const count = computeCellCount(ready, eff.pct);
                    return (
                      <div
                        key={colId}
                        className="rounded border border-slate-800/80 bg-[#080C15] px-2 py-1.5 text-[11px] font-mono-nums min-w-0"
                      >
                        <div className="text-slate-400 truncate">
                          {t(`baseScreen.v2.forces.col.${colId}` as TranslationKey)}
                        </div>
                        <div className="font-semibold text-slate-100">
                          {t('baseScreen.v2.forces.cellValue', {
                            pct: eff.pct,
                            count,
                          })}
                        </div>
                        <div className="text-slate-400">
                          {t('baseScreen.v2.forces.theoLabel', {
                            layer: mapLayerLabel(eff.layer, t),
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* D4 phone card: Civil force row (Tổng 300%) */}
          <div
            data-testid="forces-commit-card-civil"
            className="rounded border border-emerald-800/60 bg-slate-950/75 p-2.5 space-y-2 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-200 break-words">
              <span>
                {t('civilForce.commitRowLabel')} ({civilReady})
              </span>
              <span className="text-[11px] font-normal text-slate-400">
                {t('civilForce.commitTotalShort', {
                  budget: civilCommit.budget,
                })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 min-w-0">
              {FORCE_COMMIT_COLUMNS.map((colId) => {
                const pct = civilCommit.row[colId] ?? 0;
                const count = computeCellCount(civilReady, pct);
                return (
                  <div
                    key={colId}
                    className="rounded border border-slate-800/80 bg-[#080C15] px-2 py-1.5 text-[11px] font-mono-nums min-w-0"
                  >
                    <div className="text-slate-400 truncate">
                      {t(`baseScreen.v2.forces.col.${colId}` as TranslationKey)}
                    </div>
                    <div className="font-semibold text-slate-100">
                      {t('baseScreen.v2.forces.cellValue', { pct, count })}
                    </div>
                    <div className="text-slate-400">
                      {t('baseScreen.v2.forces.theoLabel', {
                        layer: mapLayerLabel(civilCommit.layer, t),
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {postedFleets.map(({ fleet, count, admiralName, roleLabel, flagshipLabel }) => (
            <div
              key={fleet.id}
              data-testid={`forces-commit-card-fleet-${fleet.id}`}
              className="rounded border border-sky-800/60 bg-slate-950/75 p-2.5 space-y-2 min-w-0"
            >
              <div className="text-xs font-bold text-sky-200 break-words">
                {t('baseScreen.v2.forces.fleetRowTitle', {
                  name: fleet.name,
                  count,
                  admiral: admiralName,
                  role: roleLabel,
                  flagship: flagshipLabel,
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5 min-w-0">
                {FORCE_COMMIT_COLUMNS.map((colId) => {
                  const pct = fleet.missionPct[colId] ?? 0;
                  const c = computeCellCount(count, pct);
                  return (
                    <div
                      key={colId}
                      className="rounded border border-slate-800/80 bg-[#080C15] px-2 py-1.5 text-[11px] font-mono-nums min-w-0"
                    >
                      <div className="text-slate-400 truncate">
                        {t(`baseScreen.v2.forces.col.${colId}` as TranslationKey)}
                      </div>
                      <div className="font-semibold text-slate-100">
                        {t('baseScreen.v2.forces.cellValue', { pct, count: c })}
                      </div>
                      <div className="text-slate-400">
                        {t('baseScreen.v2.forces.theoLabel', {
                          layer: mapLayerLabel('fleet', t),
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button data-tone="edit"
                type="button"
                data-testid={`forces-edit-fleet-pct-mobile-${fleet.id}`}
                onClick={() => setEditingFleet(fleet)}
                className="w-full min-h-[44px] px-3 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="edit" gap />
                {t('baseScreen.v2.forces.editFleetBtn')}
              </button>
            </div>
          ))}
        </div>

        {postedFleets.length === 0 && (
          <p
            data-testid="forces-no-fleets-note"
            className="text-xs text-slate-400"
          >
            {t('baseScreen.v2.forces.noFleets')}
          </p>
        )}
      </div>

      {/* 3. Existing recruit / auto-refill / support hire / supply / doctrine controls */}
      <BaseForcesTab
        sector={sector}
        baseState={baseState}
        life={life}
        pilot={pilot}
        adminConfig={adminConfig}
      />

      {/* Fleet MissionPct Editor Dialog */}
      {editingFleet && (
        <MissionPctDialog
          fleet={editingFleet}
          pilot={pilot}
          adminConfig={adminConfig}
          onClose={() => setEditingFleet(null)}
        />
      )}
    </div>
  );
}
