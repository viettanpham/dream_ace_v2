import { useEffect, useState } from 'react';
import { getMapNodes } from '../../data/maps';
import {
  DEFAULT_SIZE_WEIGHTS,
  MAX_UNITS_PER_SIDE_CEILING,
  MIN_UNITS_PER_SIDE,
  sanitizeMaxUnitsPerSide,
  sanitizeRewardSoftCapUnits,
  validateSectorSizeRange,
} from '../../engine/battleSize';
import {
  computeFixedSizeAllyCap,
  sanitizeForceCommitConfig,
} from '../../engine/forceCommit';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig, SectorSizeRange } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

type SectorSizeMode = 'default' | 'fixed' | 'weights' | 'wide';

interface WeightRowDraft {
  size: string;
  weight: string;
}

export interface BattleSizeAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

function detectMode(range: SectorSizeRange | undefined): SectorSizeMode {
  if (!range) return 'default';
  if (range.wide) return 'wide';
  if (range.weights && Object.keys(range.weights).length > 0) return 'weights';
  if (range.fixed !== undefined) return 'fixed';
  return 'default';
}

function weightsToRows(weights?: Record<number, number>): WeightRowDraft[] {
  const src =
    weights && Object.keys(weights).length > 0 ? weights : DEFAULT_SIZE_WEIGHTS;
  return Object.entries(src)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([sz, wt]) => ({ size: String(sz), weight: String(wt) }));
}

export function BattleSizeAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
}: BattleSizeAdminBlockProps) {
  const sectors = getMapNodes();
  const ceiling = sanitizeMaxUnitsPerSide(adminConfig.maxUnitsPerSide);
  const softCap = sanitizeRewardSoftCapUnits(adminConfig.rewardSoftCapUnits);
  const forceCommitCfg = sanitizeForceCommitConfig(adminConfig.forceCommit);
  const fixedSizeAllyPct = forceCommitCfg.fixedSizeAllyPct ?? 150;
  const overrides = adminConfig.sectorSizeRanges ?? {};

  const [selectedSectorId, setSelectedSectorId] = useState<string>(
    sectors[0]?.id ?? 'border_outpost'
  );
  const selectedSector =
    sectors.find((s) => s.id === selectedSectorId) ?? sectors[0];
  const currentRange = selectedSector ? overrides[selectedSector.id] : undefined;

  const [mode, setMode] = useState<SectorSizeMode>(() =>
    detectMode(currentRange)
  );
  const [fixedDraft, setFixedDraft] = useState<string>(() =>
    String(currentRange?.fixed ?? selectedSector?.squadSize ?? 4)
  );
  const [weightRows, setWeightRows] = useState<WeightRowDraft[]>(() =>
    weightsToRows(currentRange?.weights)
  );
  const [aMinDraft, setAMinDraft] = useState<string>(() =>
    String(currentRange?.wide?.allies[0] ?? 4)
  );
  const [aMaxDraft, setAMaxDraft] = useState<string>(() =>
    String(currentRange?.wide?.allies[1] ?? Math.min(8, ceiling))
  );
  const [eMinDraft, setEMinDraft] = useState<string>(() =>
    String(currentRange?.wide?.enemies[0] ?? 4)
  );
  const [eMaxDraft, setEMaxDraft] = useState<string>(() =>
    String(currentRange?.wide?.enemies[1] ?? Math.min(8, ceiling))
  );
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  useEffect(() => {
    const existing = selectedSector ? overrides[selectedSector.id] : undefined;
    setMode(detectMode(existing));
    setFixedDraft(String(existing?.fixed ?? selectedSector?.squadSize ?? 4));
    setWeightRows(weightsToRows(existing?.weights));
    setAMinDraft(String(existing?.wide?.allies[0] ?? 4));
    setAMaxDraft(
      String(existing?.wide?.allies[1] ?? Math.min(8, ceiling))
    );
    setEMinDraft(String(existing?.wide?.enemies[0] ?? 4));
    setEMaxDraft(
      String(existing?.wide?.enemies[1] ?? Math.min(8, ceiling))
    );
    setFlashMsg(null);
  }, [selectedSectorId, selectedSector?.id]);

  const buildDraftRange = (): SectorSizeRange | null => {
    if (mode === 'default') return null;
    if (mode === 'fixed') {
      return { fixed: Number(fixedDraft) };
    }
    if (mode === 'weights') {
      const weights: Record<number, number> = {};
      for (const row of weightRows) {
        const sz = Number(row.size);
        const wt = Number(row.weight);
        if (Number.isInteger(sz) && Number.isFinite(wt)) {
          weights[sz] = wt;
        }
      }
      return { weights };
    }
    return {
      wide: {
        allies: [Number(aMinDraft), Number(aMaxDraft)],
        enemies: [Number(eMinDraft), Number(eMaxDraft)],
      },
    };
  };

  const draftRange = buildDraftRange();
  const validation = validateSectorSizeRange(draftRange, ceiling);

  const errorText = (() => {
    if (validation.valid) return null;
    switch (validation.reason) {
      case 'min_gt_max':
        return t('admin.battleSize.err.minGtMax');
      case 'exceeds_ceiling':
        return t('admin.battleSize.err.exceedsCeiling', { max: ceiling });
      case 'empty_weights':
        return t('admin.battleSize.err.emptyWeights');
      default:
        return t('admin.battleSize.err.invalidSize', { max: ceiling });
    }
  })();

  const handleApplySector = () => {
    if (!selectedSector || !validation.valid) return;
    const nextMap = { ...overrides };
    if (!draftRange) {
      delete nextMap[selectedSector.id];
    } else {
      nextMap[selectedSector.id] = draftRange;
    }
    adminUpdateConfig({ sectorSizeRanges: nextMap });
    setFlashMsg(t('admin.battleSize.savedFlash'));
  };

  const handleResetSector = () => {
    if (!selectedSector) return;
    const nextMap = { ...overrides };
    delete nextMap[selectedSector.id];
    adminUpdateConfig({ sectorSizeRanges: nextMap });
    setMode('default');
    setFlashMsg(null);
  };

  const handleResetAll = () => {
    adminUpdateConfig({ sectorSizeRanges: {} });
    setMode('default');
    setFlashMsg(null);
  };

  const overrideCount = Object.keys(overrides).length;

  return (
    <div className="space-y-3 pt-2 border-t border-slate-800/80 min-w-0">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Global Battle Size Ceiling (1..50) */}
        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.battleSize.ceilingLabel')}
          </span>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.battleSize.ceilingDesc')}
          </span>
          <input
            type="number"
            min={MIN_UNITS_PER_SIDE}
            max={MAX_UNITS_PER_SIDE_CEILING}
            data-testid="admin-max-units-per-side"
            value={ceiling}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              adminUpdateConfig({
                maxUnitsPerSide: sanitizeMaxUnitsPerSide(raw),
              });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div
            data-testid="admin-battle-size-ceiling-ex"
            className="text-[11px] text-amber-300/90 leading-snug"
          >
            {t('admin.battleSize.ceilingEx', { x: ceiling })}
          </div>
        </label>

        {/* Reward Soft Cap Units (default 16) */}
        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.battleSize.rewardSoftCapLabel')}
          </span>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.battleSize.rewardSoftCapDesc')}
          </span>
          <input
            type="number"
            min={1}
            data-testid="admin-reward-soft-cap-units"
            value={softCap}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              adminUpdateConfig({
                rewardSoftCapUnits: sanitizeRewardSoftCapUnits(raw),
              });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div
            data-testid="admin-battle-size-reward-soft-cap-ex"
            className="text-[11px] text-amber-300/90 leading-snug"
          >
            {t('admin.battleSize.rewardSoftCapEx', { next: softCap + 1 })}
          </div>
        </label>

        {/* Fixed-Size Battle Ally Force Cap % (default 150, min 100) */}
        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.battleSize.fixedSizeAllyPctLabel')}
          </span>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.battleSize.fixedSizeAllyPctDesc')}
          </span>
          <input
            type="number"
            min={100}
            max={999999999}
            data-testid="admin-force-commit-fixed-size-ally-pct"
            value={fixedSizeAllyPct}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              adminUpdateConfig({
                forceCommit: sanitizeForceCommitConfig({
                  ...forceCommitCfg,
                  fixedSizeAllyPct: raw,
                }),
              });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div
            data-testid="admin-force-commit-fixed-size-ally-pct-ex"
            className="text-[11px] text-amber-300/90 leading-snug"
          >
            {t('admin.battleSize.fixedSizeAllyPctEx', {
              cap8: computeFixedSizeAllyCap(8, fixedSizeAllyPct, ceiling),
              cap4: computeFixedSizeAllyCap(4, fixedSizeAllyPct, ceiling),
            })}
          </div>
        </label>
      </div>

      {/* Per-sector Fixed / Weights / Wide Editor */}
      <div className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-300">
            {t('admin.battleSize.sectorEditorTitle')}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-mono-nums">
              {t('admin.battleSize.overrideCount', { count: overrideCount })}
            </span>
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300"
              >
                {t('admin.battleSize.resetAll')}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.battleSize.sectorLabel')}
            </span>
            <select
              data-testid="admin-sector-size-select"
              value={selectedSector?.id ?? ''}
              onChange={(e) => setSelectedSectorId(e.target.value)}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              {sectors.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} ({sec.squadSize}v{sec.squadSize}
                  {overrides[sec.id] ? ' *' : ''})
                </option>
              ))}
            </select>
            <AdminFieldHint
              testId="admin-hint-battle-size-sectorSelect"
              text={t('admin.hint.battle-size.sectorSelect')}
            />
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.battleSize.modeLabel')}
            </span>
            <select
              data-testid="admin-sector-size-mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as SectorSizeMode);
                setFlashMsg(null);
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              <option value="default">
                {t('admin.battleSize.mode.default', {
                  size: selectedSector?.squadSize ?? 4,
                })}
              </option>
              <option value="fixed">{t('admin.battleSize.mode.fixed')}</option>
              <option value="weights">
                {t('admin.battleSize.mode.weights')}
              </option>
              <option value="wide">{t('admin.battleSize.mode.wide')}</option>
            </select>
            <AdminFieldHint
              testId="admin-hint-battle-size-mode"
              text={t('admin.hint.battle-size.mode')}
            />
          </label>
        </div>

        {mode === 'fixed' && (
          <label className="space-y-1 block max-w-[260px]">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.battleSize.fixedSize')} (1–{ceiling})
            </span>
            <input
              type="number"
              min={MIN_UNITS_PER_SIDE}
              max={ceiling}
              data-testid="admin-sector-size-fixed"
              value={fixedDraft}
              onChange={(e) => {
                setFixedDraft(e.target.value);
                setFlashMsg(null);
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <AdminFieldHint
              testId="admin-hint-battle-size-fixedSize"
              text={t('admin.hint.battle-size.fixedSize')}
            />
            <div
              data-testid="admin-battle-size-fixed-ex"
              className="text-[11px] text-amber-300/90 leading-snug"
            >
              {t('admin.battleSize.fixedEx', {
                name: selectedSector?.name ?? '',
                x:
                  fixedDraft.trim() !== '' && Number.isFinite(Number(fixedDraft))
                    ? Math.floor(Number(fixedDraft))
                    : (selectedSector?.squadSize ?? 4),
              })}
            </div>
          </label>
        )}

        {mode === 'weights' && (
          <div className="space-y-2">
            <AdminFieldHint
              testId="admin-hint-battle-size-weights"
              text={t('admin.hint.battle-size.weights')}
            />
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-[11px] text-slate-400">
              <span>{t('admin.battleSize.weightsSizeCol')} (1–{ceiling})</span>
              <span>{t('admin.battleSize.weightsWeightCol')}</span>
              <span />
            </div>
            {weightRows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center"
              >
                <input
                  type="number"
                  min={MIN_UNITS_PER_SIDE}
                  max={ceiling}
                  value={row.size}
                  onChange={(e) => {
                    const next = [...weightRows];
                    next[idx] = { ...row, size: e.target.value };
                    setWeightRows(next);
                    setFlashMsg(null);
                  }}
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={row.weight}
                  onChange={(e) => {
                    const next = [...weightRows];
                    next[idx] = { ...row, weight: e.target.value };
                    setWeightRows(next);
                    setFlashMsg(null);
                  }}
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    setWeightRows(weightRows.filter((_, i) => i !== idx));
                    setFlashMsg(null);
                  }}
                  className="h-8 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300"
                >
                  {t('admin.battleSize.removeRow')}
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setWeightRows([
                  ...weightRows,
                  { size: String(Math.min(10, ceiling)), weight: '10' },
                ])
              }
              className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-sky-300"
            >
              {t('admin.battleSize.addWeightRow')}
            </button>
            {(() => {
              const valid = weightRows
                .map((r) => ({ sz: Number(r.size), wt: Number(r.weight) }))
                .filter((r) => Number.isFinite(r.sz) && r.sz > 0 && Number.isFinite(r.wt) && r.wt > 0);
              const total = valid.reduce((acc, r) => acc + r.wt, 0);
              const first = valid[0];
              if (!first || total <= 0) return null;
              return (
                <div
                  data-testid="admin-battle-size-weights-ex"
                  className="text-[11px] text-amber-300/90 leading-snug"
                >
                  {t('admin.battleSize.weightsEx', {
                    sz: first.sz,
                    wt: first.wt,
                    total,
                    pct: Math.round((first.wt / total) * 100),
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {mode === 'wide' && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-300 block">
                  {t('admin.battleSize.alliesMin')}
                </span>
                <input
                  type="number"
                  min={MIN_UNITS_PER_SIDE}
                  max={ceiling}
                  data-testid="admin-sector-wide-allies-min"
                  value={aMinDraft}
                  onChange={(e) => {
                    setAMinDraft(e.target.value);
                    setFlashMsg(null);
                  }}
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
              </label>
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-300 block">
                  {t('admin.battleSize.alliesMax')}
                </span>
                <input
                  type="number"
                  min={MIN_UNITS_PER_SIDE}
                  max={ceiling}
                  data-testid="admin-sector-wide-allies-max"
                  value={aMaxDraft}
                  onChange={(e) => {
                    setAMaxDraft(e.target.value);
                    setFlashMsg(null);
                  }}
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
              </label>
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-300 block">
                  {t('admin.battleSize.enemiesMin')}
                </span>
                <input
                  type="number"
                  min={MIN_UNITS_PER_SIDE}
                  max={ceiling}
                  data-testid="admin-sector-wide-enemies-min"
                  value={eMinDraft}
                  onChange={(e) => {
                    setEMinDraft(e.target.value);
                    setFlashMsg(null);
                  }}
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
              </label>
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-300 block">
                  {t('admin.battleSize.enemiesMax')}
                </span>
                <input
                  type="number"
                  min={MIN_UNITS_PER_SIDE}
                  max={ceiling}
                  data-testid="admin-sector-wide-enemies-max"
                  value={eMaxDraft}
                  onChange={(e) => {
                    setEMaxDraft(e.target.value);
                    setFlashMsg(null);
                  }}
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
              </label>
            </div>
            <AdminFieldHint
              testId="admin-hint-battle-size-wide"
              text={t('admin.hint.battle-size.wide')}
            />
            <div
              data-testid="admin-battle-size-wide-ex"
              className="text-[11px] text-amber-300/90 leading-snug"
            >
              {t('admin.battleSize.wideEx', {
                aMin: aMinDraft || 4,
                aMax: aMaxDraft || Math.min(8, ceiling),
                eMin: eMinDraft || 4,
                eMax: eMaxDraft || Math.min(8, ceiling),
              })}
            </div>
          </div>
        )}

        {errorText && (
          <p
            data-testid="admin-sector-size-error"
            className="text-[11px] text-rose-400 font-medium"
          >
            {errorText}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!validation.valid}
            data-testid="admin-sector-size-apply"
            onClick={handleApplySector}
            className="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30 disabled:opacity-40 text-xs font-semibold"
          >
            {t('admin.battleSize.applySector')}
          </button>
          {currentRange && (
            <button
              type="button"
              onClick={handleResetSector}
              className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300"
            >
              {t('admin.battleSize.resetSector')}
            </button>
          )}
          {flashMsg && (
            <span className="text-[11px] text-emerald-400">{flashMsg}</span>
          )}
        </div>
      </div>
    </div>
  );
}
