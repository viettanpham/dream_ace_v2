import { useEffect, useState } from 'react';
import { getActiveMap } from '../data/maps';
import { canSeeIntel } from '../engine/enemyFaction';
import type { ForceCommitView } from '../engine/forceCommit';
import { getSectorName, useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type { AdminConfig, BattleForceCommitRow } from '../types/game';
import { getEnemyNationName } from '../utils/battleDisplay';

export interface EnemyForceIntelFormat {
  mode: 'unknown' | 'approx' | 'exact';
  text: string;
}

/**
 * Formats an enemy force count according to intel level:
 * - intel <= 0: low intel -> '?'
 * - intel >= 1 and exact garrison intel unavailable: approx '~N'
 * - baseGarrison intel unlocked (intel >= 3 by default): exact 'N'
 */
export function formatEnemyForceByIntel(
  enemyCount: number,
  intelLevel: number,
  adminConfig?: Pick<AdminConfig, 'nation'> | null,
  obeyIntel = true
): EnemyForceIntelFormat {
  const safeCount = Math.max(0, Math.round(enemyCount));
  if (!obeyIntel) {
    return { mode: 'exact', text: String(safeCount) };
  }
  const safeIntel = Math.max(0, Math.floor(intelLevel));
  if (safeIntel <= 0) {
    return { mode: 'unknown', text: '?' };
  }
  if (canSeeIntel('baseGarrison', safeIntel, adminConfig)) {
    return { mode: 'exact', text: String(safeCount) };
  }
  return { mode: 'approx', text: `~${safeCount}` };
}

export interface ForceCommitPanelProps {
  view: ForceCommitView;
  intelLevel: number;
  compact?: boolean;
  enemyFactionName?: string | null;
}

interface BaseAggregatedRow {
  sectorId: string;
  count: number;
}

function aggregateRowsByBase(
  rows: readonly BattleForceCommitRow[]
): BaseAggregatedRow[] {
  const bySector = new Map<string, number>();
  const order: string[] = [];
  for (const row of rows) {
    if (!bySector.has(row.sectorId)) {
      bySector.set(row.sectorId, row.count);
      order.push(row.sectorId);
    } else {
      bySector.set(row.sectorId, (bySector.get(row.sectorId) ?? 0) + row.count);
    }
  }
  return order.map((sectorId) => ({
    sectorId,
    count: bySector.get(sectorId) ?? 0,
  }));
}

export function ForceCommitPanel({
  view,
  intelLevel,
  compact = false,
  enemyFactionName,
}: ForceCommitPanelProps) {
  const { lang, t } = useI18n();
  const storePilot = useGameStore((s) => s.pilot);
  const storeMapPack = useGameStore((s) => s.adminConfig?.mapPack);
  const [expanded, setExpanded] = useState<boolean>(() => !compact);

  useEffect(() => {
    setExpanded(!compact);
  }, [compact]);

  const allyTotal = view.ally.hasCommittingBase
    ? view.ally.totalInBattle
    : view.ally.nonBaseCount;
  const enemyTotal = view.enemy.hasCommittingBase
    ? view.enemy.totalInBattle
    : view.enemy.totalInBattle > 0
    ? view.enemy.totalInBattle
    : view.enemy.nonBaseCount;

  const safeIntel = Math.max(0, Math.floor(intelLevel));
  const enemyAggregated =
    safeIntel === 1 ? aggregateRowsByBase(view.enemy.rows) : [];

  const resolvedEnemyFactionName =
    typeof enemyFactionName === 'string' && enemyFactionName.trim().length > 0
      ? enemyFactionName.trim()
      : getEnemyNationName(storePilot, storeMapPack, getActiveMap());

  const groupLabel = (group: BattleForceCommitRow['group']): string =>
    t(`forceCommit.group.${group}` as TranslationKey);

  const layerLabel = (
    layer: BattleForceCommitRow['layer'],
    side: 'ally' | 'enemy'
  ): string => {
    if (layer === 'admin' && side === 'enemy') {
      return resolvedEnemyFactionName || t('forceCommit.layer.enemyFallback');
    }
    return t(`forceCommit.layer.${layer}` as TranslationKey);
  };

  return (
    <div
      data-testid="force-commit-panel"
      className="pt-1 border-t border-slate-800/70 space-y-1.5 min-w-0"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <button
          type="button"
          data-testid="force-commit-toggle"
          aria-expanded={expanded}
          aria-label={t('forceCommit.panel.toggleAria')}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-slate-100 cursor-pointer min-w-0 text-left"
        >
          <span aria-hidden="true" className="text-slate-400 shrink-0">
            {expanded ? '▾' : '▸'}
          </span>
          <span className="truncate">{t('forceCommit.panel.title')}</span>
        </button>
        <span className="text-[11px] font-mono-nums text-slate-400 shrink-0">
          {allyTotal} vs {safeIntel === 0 ? `~${enemyTotal}` : enemyTotal}
        </span>
      </div>

      {expanded && (
        <div
          data-testid="force-commit-body"
          className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0"
        >
          {/* Ally side */}
          <div
            data-testid="force-commit-ally-col"
            className="rounded border border-slate-800 bg-slate-950/75 px-2.5 py-2 space-y-1 min-w-0"
          >
            <div
              data-testid="force-commit-ally-header"
              className="text-[11px] font-bold tracking-wide text-slate-200 font-mono-nums border-b border-slate-800/80 pb-1"
            >
              {t('forceCommit.panel.allyHeader', { n: allyTotal })}
            </div>

            <div className="space-y-0.5 text-xs text-slate-300 min-w-0">
              {view.ally.nonBaseCount > 0 && (
                <div
                  data-testid="force-commit-ally-cmd"
                  className="flex items-center justify-between gap-2 min-w-0"
                >
                  <span className="truncate">
                    {t('forceCommit.panel.cmdEscorts')}
                  </span>
                  <span className="font-mono-nums text-slate-200 shrink-0">
                    {view.ally.nonBaseCount}
                  </span>
                </div>
              )}

              {view.ally.rows.length > 0 ? (
                view.ally.rows.map((row, idx) => (
                  <div
                    key={`${row.sectorId}-${row.group}-${idx}`}
                    data-testid={`force-commit-ally-row-${idx}`}
                    className="flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="truncate text-slate-300">
                      {getSectorName(lang, row.sectorId)} ·{' '}
                      {groupLabel(row.group)}
                    </span>
                    <span className="font-mono-nums text-slate-200 shrink-0">
                      {row.count} ({layerLabel(row.layer, 'ally')})
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-[11px] text-slate-400">
                  {t('forceCommit.panel.noBaseForces')}
                </div>
              )}

              {view.ally.stayedHome > 0 && (
                <div
                  data-testid="force-commit-ally-stayed-home"
                  className="pt-0.5 text-[11px] text-slate-400 font-mono-nums break-words"
                >
                  {t('forceCommit.panel.stayedHome', {
                    n: view.ally.stayedHome,
                    cap: view.ally.battleCeiling,
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Enemy side (filtered by intel level) */}
          <div
            data-testid="force-commit-enemy-col"
            className="rounded border border-slate-800 bg-slate-950/75 px-2.5 py-2 space-y-1 min-w-0"
          >
            <div
              data-testid="force-commit-enemy-header"
              className="text-[11px] font-bold tracking-wide text-slate-200 font-mono-nums border-b border-slate-800/80 pb-1"
            >
              {safeIntel === 0
                ? t('forceCommit.panel.enemyHeaderApprox', { n: enemyTotal })
                : t('forceCommit.panel.enemyHeader', { n: enemyTotal })}
            </div>

            <div className="space-y-0.5 text-xs text-slate-300 min-w-0">
              {safeIntel === 0 ? (
                <div
                  data-testid="force-commit-enemy-approx"
                  className="font-mono-nums text-slate-200"
                >
                  {t('forceCommit.panel.enemyApprox', { n: enemyTotal })}
                </div>
              ) : safeIntel === 1 ? (
                <>
                  {enemyAggregated.length > 0 ? (
                    enemyAggregated.map((agg, idx) => (
                      <div
                        key={`${agg.sectorId}-${idx}`}
                        data-testid={`force-commit-enemy-base-${idx}`}
                        className="flex items-center justify-between gap-2 min-w-0"
                      >
                        <span className="truncate text-slate-300">
                          {getSectorName(lang, agg.sectorId)}
                        </span>
                        <span className="font-mono-nums text-slate-200 shrink-0">
                          {agg.count}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      {t('forceCommit.panel.noBaseForces')}
                    </div>
                  )}
                  {view.enemy.stayedHome > 0 && (
                    <div
                      data-testid="force-commit-enemy-stayed-home"
                      className="pt-0.5 text-[11px] text-slate-400 font-mono-nums break-words"
                    >
                      {t('forceCommit.panel.stayedHome', {
                        n: view.enemy.stayedHome,
                        cap: view.enemy.battleCeiling,
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {view.enemy.rows.length > 0 ? (
                    view.enemy.rows.map((row, idx) => (
                      <div
                        key={`${row.sectorId}-${row.group}-${idx}`}
                        data-testid={`force-commit-enemy-row-${idx}`}
                        className="flex items-center justify-between gap-2 min-w-0"
                      >
                        <span className="truncate text-slate-300">
                          {getSectorName(lang, row.sectorId)} ·{' '}
                          {groupLabel(row.group)}
                        </span>
                        <span className="font-mono-nums text-slate-200 shrink-0">
                          {row.count} ({layerLabel(row.layer, 'enemy')})
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      {t('forceCommit.panel.noBaseForces')}
                    </div>
                  )}
                  {view.enemy.stayedHome > 0 && (
                    <div
                      data-testid="force-commit-enemy-stayed-home"
                      className="pt-0.5 text-[11px] text-slate-400 font-mono-nums break-words"
                    >
                      {t('forceCommit.panel.stayedHome', {
                        n: view.enemy.stayedHome,
                        cap: view.enemy.battleCeiling,
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
