import { useMemo } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { sanitizeThreatConfig } from '../../engine/migration';
import {
  applyEnemyCountBonus,
  applyEnemyGearBonus,
  countCapturedBases,
  resolveAlertTier,
} from '../../engine/threat';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BattleKind,
  ThreatAlertTier,
  ThreatConfig,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface ThreatAdminBlockProps {
  onFlash?: (msg: string) => void;
}

const ALERT_BATTLE_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
];

function clampNum(raw: number, min: number, max: number): number {
  if (!Number.isFinite(raw)) return min;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

export function ThreatAdminBlock({ onFlash }: ThreatAdminBlockProps) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const threat = useMemo(
    () => sanitizeThreatConfig(adminConfig.threat),
    [adminConfig.threat]
  );
  const battleCeiling = Math.max(
    1,
    Math.min(50, Math.round(adminConfig.maxUnitsPerSide ?? 50))
  );

  const commitThreat = (next: ThreatConfig) => {
    adminUpdateConfig({ threat: next });
  };

  const capturedCount = countCapturedBases(pilot);
  const sortedTiers = useMemo(
    () => [...threat.alert.tiers].sort((a, b) => a.minBases - b.minBases),
    [threat.alert.tiers]
  );
  const resolvedTier = resolveAlertTier(threat.alert, capturedCount);
  const firstMinBases = sortedTiers[0]?.minBases ?? 0;

  const updateAlertPatch = (patch: Partial<ThreatConfig['alert']>) => {
    commitThreat({
      ...threat,
      alert: {
        ...threat.alert,
        ...patch,
      },
    });
  };

  const handleTierChange = (
    idx: number,
    field: keyof ThreatAlertTier,
    rawVal: number
  ) => {
    const nextTiers = sortedTiers.map((row, rIdx) => {
      if (rIdx !== idx) return { ...row };
      if (field === 'minBases') {
        return {
          ...row,
          minBases: clampNum(rawVal, 1, 999999999),
        };
      }
      if (field === 'shipPct') {
        return {
          ...row,
          shipPct: clampNum(rawVal, 0, 100),
        };
      }
      return {
        ...row,
        gearPlus: clampNum(rawVal, 0, 999999999),
      };
    });
    nextTiers.sort((a, b) => a.minBases - b.minBases);
    updateAlertPatch({ tiers: nextTiers });
  };

  const handleAddTier = () => {
    if (sortedTiers.length >= 10) return;
    const lastMin = sortedTiers[sortedTiers.length - 1]?.minBases ?? 0;
    const nextMin = Math.max(1, lastMin + 3);
    const nextTiers: ThreatAlertTier[] = [
      ...sortedTiers,
      { minBases: nextMin, shipPct: 10, gearPlus: 1 },
    ].sort((a, b) => a.minBases - b.minBases);
    updateAlertPatch({ tiers: nextTiers });
  };

  const handleRemoveTier = (idx: number) => {
    const nextTiers = sortedTiers.filter((_, rIdx) => rIdx !== idx);
    updateAlertPatch({ tiers: nextTiers });
  };

  const handleReset = () => {
    adminUpdateConfig({ threat: sanitizeThreatConfig(undefined) });
    onFlash?.(t('admin.threat.resetFlash'));
  };

  const maxShipExampleOut = applyEnemyCountBonus(
    6,
    threat.alert.maxShipPct,
    battleCeiling,
    threat.alert.minPlusOneShip
  );
  const maxGearExampleOut = applyEnemyGearBonus(10, threat.alert.maxGearPlus);
  const minPlusOneExampleOut = applyEnemyCountBonus(
    4,
    10,
    battleCeiling,
    threat.alert.minPlusOneShip
  );
  const rewardShareExample = Math.round(
    (20 * threat.alert.rewardSharePct) / 100
  );

  return (
    <div data-testid="admin-threat-block" className="space-y-3 min-w-0">
      {/* (a) Two global modifier switches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 min-w-0">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-slate-200">
              {t('admin.threat.enemyCountEnabled')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-threat-enemy-count-switch"
              checked={threat.enemyCountEnabled}
              onChange={(e) =>
                commitThreat({
                  ...threat,
                  enemyCountEnabled: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
            />
          </label>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('admin.threat.offSkipsEvents')}
          </p>
        </div>

        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 min-w-0">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-slate-200">
              {t('admin.threat.enemyGearEnabled')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-threat-enemy-gear-switch"
              checked={threat.enemyGearEnabled}
              onChange={(e) =>
                commitThreat({
                  ...threat,
                  enemyGearEnabled: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
            />
          </label>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('admin.threat.offSkipsEvents')}
          </p>
        </div>
      </div>

      {/* (b) Alert switch + current pilot status line */}
      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 min-w-0">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-xs font-semibold text-slate-200">
            {t('admin.threat.alertEnabled')}
          </span>
          <input
            type="checkbox"
            data-testid="admin-threat-alert-switch"
            checked={threat.alert.enabled}
            onChange={(e) => updateAlertPatch({ enabled: e.target.checked })}
            className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
          />
        </label>
        <AdminFieldHint
          testId="admin-hint-threat-alertEnabled"
          text={t('admin.hint.threat.alertEnabled')}
        />
        <p
          data-testid="admin-threat-status"
          className="text-xs font-mono-nums text-sky-300 leading-snug break-words"
        >
          {resolvedTier.level > 0
            ? t('admin.threat.statusActive', {
                captured: capturedCount,
                level: resolvedTier.level,
                shipPct: resolvedTier.shipPct,
                gearPlus: resolvedTier.gearPlus,
              })
            : sortedTiers.length > 0
              ? t('admin.threat.statusBelow', { min: firstMinBases })
              : t('admin.threat.statusNoTiers')}
        </p>
      </div>

      {/* (c) Tier table */}
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            {t('admin.threat.tiersTitle')} ({sortedTiers.length}/10)
          </span>
          <button
            type="button"
            data-testid="admin-threat-add-tier"
            disabled={sortedTiers.length >= 10}
            onClick={handleAddTier}
            className="min-h-[32px] px-2.5 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-sky-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{t('admin.threat.addTier')}</span>
          </button>
        </div>

        <div className="space-y-0.5">
          <AdminFieldHint
            testId="admin-hint-threat-tierMinBases"
            text={t('admin.hint.threat.tierMinBases')}
          />
          <AdminFieldHint
            testId="admin-hint-threat-tierShipPct"
            text={t('admin.hint.threat.tierShipPct')}
          />
          <AdminFieldHint
            testId="admin-hint-threat-tierGearPlus"
            text={t('admin.hint.threat.tierGearPlus')}
          />
        </div>

        <div className="overflow-x-auto min-w-0 rounded border border-slate-800 bg-slate-950/60">
          <table className="w-full min-w-[520px] text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400 text-left">
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.threat.colMinBases')}
                </th>
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.threat.colShipPct')}
                </th>
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.threat.colGearPlus')}
                </th>
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.threat.colExample')}
                </th>
                <th className="py-1.5 px-2 w-16" />
              </tr>
            </thead>
            <tbody>
              {sortedTiers.map((row, idx) => {
                const effectivePct = Math.min(
                  threat.alert.maxShipPct,
                  row.shipPct
                );
                const effectiveGear = Math.min(
                  threat.alert.maxGearPlus,
                  row.gearPlus
                );
                const exShips = applyEnemyCountBonus(
                  6,
                  effectivePct,
                  battleCeiling,
                  threat.alert.minPlusOneShip
                );
                const exGearLv = applyEnemyGearBonus(20, effectiveGear);
                return (
                  <tr
                    key={`${idx}-${row.minBases}`}
                    data-testid={`admin-threat-tier-row-${idx}`}
                    className="border-b border-slate-800/70 last:border-b-0"
                  >
                    <td className="py-1.5 px-2 align-top">
                      <input
                        type="number"
                        min={1}
                        max={999999999}
                        data-testid={`admin-threat-tier-min-${idx}`}
                        value={row.minBases}
                        onChange={(e) =>
                          handleTierChange(
                            idx,
                            'minBases',
                            Number(e.target.value)
                          )
                        }
                        className="w-20 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                      <span
                        data-testid={`admin-threat-tier-min-ex-${idx}`}
                        className="mt-0.5 block text-[10px] font-mono-nums text-sky-300/90 leading-snug"
                      >
                        {t('admin.threat.tierMinBasesEx', { x: row.minBases })}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 align-top">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        data-testid={`admin-threat-tier-ship-${idx}`}
                        value={row.shipPct}
                        onChange={(e) =>
                          handleTierChange(
                            idx,
                            'shipPct',
                            Number(e.target.value)
                          )
                        }
                        className="w-20 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2 align-top">
                      <input
                        type="number"
                        min={0}
                        max={999999999}
                        data-testid={`admin-threat-tier-gear-${idx}`}
                        value={row.gearPlus}
                        onChange={(e) =>
                          handleTierChange(
                            idx,
                            'gearPlus',
                            Number(e.target.value)
                          )
                        }
                        className="w-20 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                      <span
                        data-testid={`admin-threat-tier-gear-ex-${idx}`}
                        className="mt-0.5 block text-[10px] font-mono-nums text-sky-300/90 leading-snug whitespace-nowrap"
                      >
                        {t('admin.threat.tierGearPlusEx', { lv: exGearLv })}
                      </span>
                    </td>
                    <td
                      data-testid={`admin-threat-tier-ex-${idx}`}
                      className="py-1.5 px-2 align-top font-mono-nums text-sky-300 whitespace-nowrap"
                    >
                      {t('admin.threat.tierExample', { out: exShips })}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <button
                        type="button"
                        data-testid={`admin-threat-tier-remove-${idx}`}
                        onClick={() => handleRemoveTier(idx)}
                        aria-label={t('admin.threat.removeTier')}
                        className="h-8 px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 shrink-0" />
                        <span>{t('admin.threat.removeTier')}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* (d) Caps, minPlusOneShip, rewardSharePct */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 block min-w-0">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.threat.maxShipPct')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            data-testid="admin-threat-max-ship-pct"
            value={threat.alert.maxShipPct}
            onChange={(e) =>
              updateAlertPatch({
                maxShipPct: clampNum(Number(e.target.value), 0, 100),
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-threat-maxShipPct"
            text={t('admin.hint.threat.maxShipPct')}
          />
          <span
            data-testid="admin-threat-max-ship-pct-ex"
            className="text-[11px] text-sky-300 block font-mono-nums"
          >
            {t('admin.threat.maxShipPctEx', { out: maxShipExampleOut })}
          </span>
        </label>

        <label className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 block min-w-0">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.threat.maxGearPlus')}
          </span>
          <input
            type="number"
            min={0}
            max={999999999}
            data-testid="admin-threat-max-gear-plus"
            value={threat.alert.maxGearPlus}
            onChange={(e) =>
              updateAlertPatch({
                maxGearPlus: clampNum(Number(e.target.value), 0, 999999999),
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-threat-maxGearPlus"
            text={t('admin.hint.threat.maxGearPlus')}
          />
          <span
            data-testid="admin-threat-max-gear-plus-ex"
            className="text-[11px] text-sky-300 block font-mono-nums"
          >
            {t('admin.threat.maxGearPlusEx', {
              plus: threat.alert.maxGearPlus,
              out: maxGearExampleOut,
            })}
          </span>
        </label>

        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 min-w-0">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-slate-200">
              {t('admin.threat.minPlusOneShip')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-threat-min-plus-one"
              checked={threat.alert.minPlusOneShip}
              onChange={(e) =>
                updateAlertPatch({ minPlusOneShip: e.target.checked })
              }
              className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
            />
          </label>
          <AdminFieldHint
            testId="admin-hint-threat-minPlusOneShip"
            text={t('admin.hint.threat.minPlusOneShip')}
          />
          <span
            data-testid="admin-threat-min-plus-one-ex"
            className="text-[11px] text-sky-300 block font-mono-nums"
          >
            {t('admin.threat.minPlusOneShipEx', {
              out: minPlusOneExampleOut,
            })}
          </span>
        </div>

        <label className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 block min-w-0">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.threat.rewardSharePct')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            data-testid="admin-threat-reward-share"
            value={threat.alert.rewardSharePct}
            onChange={(e) =>
              updateAlertPatch({
                rewardSharePct: clampNum(Number(e.target.value), 0, 100),
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-threat-rewardSharePct"
            text={t('admin.hint.threat.rewardSharePct')}
          />
          <span
            data-testid="admin-threat-reward-share-ex"
            className="text-[11px] text-sky-300 block font-mono-nums"
          >
            {t('admin.threat.rewardSharePctEx', {
              share: rewardShareExample,
            })}
          </span>
        </label>
      </div>

      {/* (e) Battle kinds checkboxes */}
      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-2 min-w-0">
        <span className="text-xs font-semibold text-slate-200 block">
          {t('admin.threat.kindsTitle')}
        </span>
        <AdminFieldHint
          testId="admin-hint-threat-kinds"
          text={t('admin.hint.threat.kinds')}
        />
        <div className="flex flex-wrap gap-2">
          {ALERT_BATTLE_KINDS.map((kind) => (
            <label
              key={kind}
              className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              <input
                type="checkbox"
                data-testid={`admin-threat-kind-${kind}`}
                checked={Boolean(threat.alert.kinds[kind])}
                onChange={(e) =>
                  updateAlertPatch({
                    kinds: {
                      ...threat.alert.kinds,
                      [kind]: e.target.checked,
                    },
                  })
                }
                className="w-3.5 h-3.5 accent-sky-500 cursor-pointer"
              />
              <span>{t(`admin.threat.kind.${kind}`)}</span>
            </label>
          ))}
        </div>
      </div>

      {/* (f) Reset defaults */}
      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-threat-reset"
          onClick={handleReset}
          className="min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.threat.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}
