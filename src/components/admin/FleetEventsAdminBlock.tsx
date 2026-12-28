import React, { useState } from 'react';
import { Copy, RotateCcw, Trash2 } from 'lucide-react';
import {
  cloneFleetEventsConfig,
  DEFAULT_FLEET_EVENTS_CONFIG,
  deleteFleetEventRow,
  duplicateFleetEventRow,
  FLEET_EVENT_MAX_NUMBER,
  formatFleetEventBanner,
  sanitizeFleetEventRow,
  sanitizeFleetEventsConfig,
} from '../../engine/fleetEvents';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  FleetEventLeaderAppears,
  FleetEventLeaderKind,
  FleetEventLeaderRow,
  FleetEventRowConfig,
  FleetEventsConfig,
} from '../../types/game';

interface FleetEventsAdminBlockProps {
  onFlash?: (msg: string) => void;
}

function clampField(value: number, min: number, max: number, isInt = false): number {
  if (!Number.isFinite(value)) return min;
  const clamped = Math.max(min, Math.min(max, value));
  return isInt ? Math.floor(clamped) : clamped;
}

export function FleetEventsAdminBlock({ onFlash }: FleetEventsAdminBlockProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg: FleetEventsConfig = sanitizeFleetEventsConfig(adminConfig.fleetEvents);
  const [expandedId, setExpandedId] = useState<string>(cfg.rows[0]?.id ?? '');

  const saveConfig = (next: FleetEventsConfig) => {
    adminUpdateConfig({ fleetEvents: sanitizeFleetEventsConfig(next) });
  };

  const updateRow = (rowId: string, patch: Partial<FleetEventRowConfig>) => {
    const nextRows = cfg.rows.map((r) =>
      r.id === rowId ? sanitizeFleetEventRow({ ...r, ...patch }, r) : r
    );
    saveConfig({ ...cfg, rows: nextRows });
  };

  const handleDuplicate = (rowId: string) => {
    const nextRows = duplicateFleetEventRow(cfg.rows, rowId);
    saveConfig({ ...cfg, rows: nextRows });
    const newest = nextRows[nextRows.length - 1];
    if (newest) setExpandedId(newest.id);
    onFlash?.(t('admin.fleetEvents.duplicated'));
  };

  const handleDelete = (rowId: string) => {
    const nextRows = deleteFleetEventRow(cfg.rows, rowId);
    saveConfig({ ...cfg, rows: nextRows });
    if (expandedId === rowId) {
      setExpandedId(nextRows[0]?.id ?? '');
    }
    onFlash?.(t('admin.fleetEvents.deleted'));
  };

  const handleReset = () => {
    const defaults = cloneFleetEventsConfig(DEFAULT_FLEET_EVENTS_CONFIG);
    saveConfig(defaults);
    setExpandedId(defaults.rows[0]?.id ?? '');
    onFlash?.(t('admin.fleetEvents.resetDone'));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 p-3">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-100">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => saveConfig({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-teal-400"
          />
          <span>{t('admin.fleetEvents.enabled')}</span>
        </label>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{lang === 'en' ? 'Reset defaults' : 'Khôi phục mặc định'}</span>
        </button>
      </div>

      <div className="space-y-3">
        {cfg.rows.map((row) => {
          const isOpen = expandedId === row.id;
          const previewBanner = formatFleetEventBanner(row.bannerTemplate, {
            leader: row.leaderNames[0] ?? 'Kael Vex',
            fleet: row.fleetNames[0] ?? 'Huyết Lang',
            count: row.poolStartMin,
            bases: lang === 'en' ? 'Sector A, Sector B' : 'Căn cứ A, Căn cứ B',
          });
          const sampleWinLoss = Math.floor((10 * row.poolLossOnWinPct) / 100);
          const sampleLossGain = Math.floor((4 * row.poolGainOnLossPct) / 100);
          const samplePoolMax = Math.round(row.poolStartMax * row.poolMaxMult);

          return (
            <div
              key={row.id}
              className="rounded-lg border border-slate-700/80 bg-slate-900/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) =>
                      updateRow(row.id, { enabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-teal-400"
                  />
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : row.id)}
                    className="text-left"
                  >
                    <div className="text-sm font-semibold text-slate-100">
                      {row.name}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        ({row.id} · {row.leaderKind})
                      </span>
                    </div>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(row.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-teal-600/60 bg-teal-950/50 px-2.5 py-1 text-xs font-medium text-teal-200 hover:bg-teal-900/60"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t('admin.fleetEvents.duplicate')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(row.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-rose-600/60 bg-rose-950/50 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-900/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t('admin.fleetEvents.delete')}</span>
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-slate-800 p-3 text-xs text-slate-200">
                  <div className="rounded border border-slate-700/70 bg-slate-950/60 p-2 text-[11px] text-slate-300">
                    <span className="font-semibold text-teal-300">
                      {lang === 'en' ? 'Live example: ' : 'Ví dụ thực tế: '}
                    </span>
                    <span>{previewBanner}</span>
                    <div className="mt-1 text-slate-400">
                      {lang === 'en'
                        ? `Pool ${row.poolStartMin}–${row.poolStartMax} (max ${samplePoolMax}); kill 10 -> pool -${sampleWinLoss}; lose 4 -> pool +${sampleLossGain}; final at <= ${row.finalAt}; reward x${row.prizeMult}.`
                        : `Đoàn ${row.poolStartMin}–${row.poolStartMax} (tối đa ${samplePoolMax}); diệt 10 địch -> đoàn -${sampleWinLoss}; mất 4 phe ta -> đoàn +${sampleLossGain}; sào huyệt khi <= ${row.finalAt}; thưởng x${row.prizeMult}.`}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('admin.fleetEvents.name')}</span>
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateRow(row.id, { name: e.target.value })}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('admin.fleetEvents.leaderKind')}</span>
                      <select
                        value={row.leaderKind}
                        onChange={(e) =>
                          updateRow(row.id, {
                            leaderKind: e.target.value as FleetEventLeaderKind,
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      >
                        <option value="gear">gear</option>
                        <option value="mothership">mothership</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('admin.fleetEvents.leaderAppears')}</span>
                      <select
                        value={row.leaderAppears}
                        onChange={(e) =>
                          updateRow(row.id, {
                            leaderAppears: e.target.value as FleetEventLeaderAppears,
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      >
                        <option value="final">final</option>
                        <option value="always">always</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('admin.fleetEvents.leaderRow')}</span>
                      <select
                        value={row.leaderRow}
                        onChange={(e) =>
                          updateRow(row.id, {
                            leaderRow: e.target.value as FleetEventLeaderRow,
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      >
                        <option value="any">any</option>
                        <option value="rear">rear</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('admin.fleetEvents.allInLabel')}</span>
                      <input
                        type="text"
                        value={row.allInLabel}
                        onChange={(e) =>
                          updateRow(row.id, { allInLabel: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-3 pt-4">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={row.allowRetreat}
                          onChange={(e) =>
                            updateRow(row.id, { allowRetreat: e.target.checked })
                          }
                        />
                        <span>{t('admin.fleetEvents.allowRetreat')}</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={row.pauseTangVien}
                          onChange={(e) =>
                            updateRow(row.id, { pauseTangVien: e.target.checked })
                          }
                        />
                        <span>{t('admin.fleetEvents.pauseTangVien')}</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={row.allowAllIn}
                          onChange={(e) =>
                            updateRow(row.id, { allowAllIn: e.target.checked })
                          }
                        />
                        <span>{t('admin.fleetEvents.allowAllIn')}</span>
                      </label>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-slate-400">
                      {t('admin.fleetEvents.bannerTemplate')} ({'{leader} {fleet} {count} {bases}'})
                    </span>
                    <input
                      type="text"
                      value={row.bannerTemplate}
                      onChange={(e) =>
                        updateRow(row.id, { bannerTemplate: e.target.value })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-slate-400">
                        {t('admin.fleetEvents.leaderNames')} (,)
                      </span>
                      <input
                        type="text"
                        value={row.leaderNames.join(', ')}
                        onChange={(e) =>
                          updateRow(row.id, {
                            leaderNames: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">
                        {t('admin.fleetEvents.fleetNames')} (,)
                      </span>
                      <input
                        type="text"
                        value={row.fleetNames.join(', ')}
                        onChange={(e) =>
                          updateRow(row.id, {
                            fleetNames: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {(
                      [
                        ['poolStartMin', 'Pool min', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['poolStartMax', 'Pool max', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['poolMaxMult', 'Pool max x', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['battleMin', 'Battle min', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['battleMax', 'Battle max', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['battleCapMultOfBase', 'Base cap x (0 off)', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['poolLossOnWinPct', 'Pool loss win %', 0, 100, false],
                        ['poolGainOnLossPct', 'Pool gain loss %', 0, 100, false],
                        ['finalAt', 'Final at <=', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['growthAmount', 'Growth +', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['growthEveryDays', 'Growth days', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['defendWinBonus', 'Defend win +', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['retreatBonus', 'Retreat +', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['leaderLevelPlus', 'Leader Lv +', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['leaderHpMult', 'Leader HP x', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['prizeMult', 'Prize x', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['escapePrizeMin', 'Escape prize min', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['escapePrizeMax', 'Escape prize max', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['stunStacks', 'Stun stacks', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['durationDays', 'Duration (days)', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['areaHops', 'Area hops', 0, FLEET_EVENT_MAX_NUMBER, true],
                        ['spawnChancePctPerDay', 'Spawn %/day', 0, 100, false],
                        ['pirateSpawnMult', 'Pirate spawn x', 0, FLEET_EVENT_MAX_NUMBER, false],
                        ['tradeMultPct', 'Trade %', 0, 100, false],
                        ['convoyAmbushBonus', 'Convoy ambush +%', 0, 100, false],
                      ] as const
                    ).map(([key, label, min, max, isInt]) => (
                      <label key={key} className="space-y-1">
                        <span className="text-slate-400">{label}</span>
                        <input
                          type="number"
                          min={min}
                          max={max}
                          step={isInt ? 1 : 0.05}
                          value={Number(row[key] ?? 0)}
                          onChange={(e) =>
                            updateRow(row.id, {
                              [key]: clampField(
                                Number(e.target.value),
                                min,
                                max,
                                isInt
                              ),
                            } as Partial<FleetEventRowConfig>)
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
