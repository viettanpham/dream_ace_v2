import { useState } from 'react';
import {
  cloneStunConfig,
  DEFAULT_STUN_CONFIG,
  sanitizeStunConfig,
  STUN_MAX_ADMIN_NUMBER,
} from '../../engine/stunConfig';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface StunAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export function StunAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
}: StunAdminBlockProps) {
  const cfg = sanitizeStunConfig(adminConfig.stun);
  const [newBossId, setNewBossId] = useState('');
  const [newMaxStacks, setNewMaxStacks] = useState(
    String(cfg.bossResist.default.maxStacks)
  );
  const [newCooldownTurns, setNewCooldownTurns] = useState(
    String(cfg.bossResist.default.cooldownTurns)
  );

  const commit = (next: ReturnType<typeof sanitizeStunConfig>) => {
    adminUpdateConfig({ stun: sanitizeStunConfig(next) });
  };

  const clampInt = (rawValue: string): number | null => {
    if (rawValue === '') return null;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return null;
    return Math.min(STUN_MAX_ADMIN_NUMBER, Math.max(0, Math.floor(parsed)));
  };

  const updateImmunityTurns = (rawValue: string) => {
    const val = clampInt(rawValue);
    if (val === null) return;
    commit({ ...cfg, immunityTurnsAfter: val });
  };

  const updateDefaultBossField = (
    field: 'maxStacks' | 'cooldownTurns',
    rawValue: string
  ) => {
    const val = clampInt(rawValue);
    if (val === null) return;
    commit({
      ...cfg,
      bossResist: {
        ...cfg.bossResist,
        default: {
          ...cfg.bossResist.default,
          [field]: val,
        },
      },
    });
  };

  const updateOverrideField = (
    bossId: string,
    field: 'maxStacks' | 'cooldownTurns',
    rawValue: string
  ) => {
    const val = clampInt(rawValue);
    if (val === null) return;
    const existing = cfg.bossResist.byBossId[bossId] ?? cfg.bossResist.default;
    commit({
      ...cfg,
      bossResist: {
        ...cfg.bossResist,
        byBossId: {
          ...cfg.bossResist.byBossId,
          [bossId]: {
            ...existing,
            [field]: val,
          },
        },
      },
    });
  };

  const addBossOverride = () => {
    const trimmed = newBossId.trim();
    if (!trimmed) return;
    const stacks = clampInt(newMaxStacks) ?? cfg.bossResist.default.maxStacks;
    const cd =
      clampInt(newCooldownTurns) ?? cfg.bossResist.default.cooldownTurns;
    commit({
      ...cfg,
      bossResist: {
        ...cfg.bossResist,
        byBossId: {
          ...cfg.bossResist.byBossId,
          [trimmed]: { maxStacks: stacks, cooldownTurns: cd },
        },
      },
    });
    setNewBossId('');
  };

  const removeBossOverride = (bossId: string) => {
    const nextMap = { ...cfg.bossResist.byBossId };
    delete nextMap[bossId];
    commit({
      ...cfg,
      bossResist: {
        ...cfg.bossResist,
        byBossId: nextMap,
      },
    });
  };

  const overrideEntries = Object.entries(cfg.bossResist.byBossId).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-stun-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.stun.enabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.stun.enabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-stun-enabled"
            checked={cfg.enabled}
            onChange={(e) => commit({ ...cfg, enabled: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <button
          type="button"
          data-testid="admin-stun-reset"
          onClick={() =>
            adminUpdateConfig({ stun: cloneStunConfig(DEFAULT_STUN_CONFIG) })
          }
          className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          {t('admin.stun.resetBtn')}
        </button>
      </div>

      {/* Control immunity after stun */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.stun.immunityTurnsLabel')}
          </span>
          <AdminFieldHint
            testId="admin-hint-stun-immunityTurnsAfter"
            text={t('admin.hint.stun.immunityTurnsAfter')}
          />
          <input
            type="number"
            min={0}
            max={STUN_MAX_ADMIN_NUMBER}
            data-testid="admin-stun-immunity-turns"
            value={cfg.immunityTurnsAfter}
            onChange={(e) => updateImmunityTurns(e.target.value)}
            className="w-full sm:w-44 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <span
            data-testid="admin-stun-immunity-ex"
            className="text-[11px] text-amber-300 leading-snug block"
          >
            {cfg.immunityTurnsAfter > 0
              ? t('admin.stun.immunityTurnsEx', {
                  turns: cfg.immunityTurnsAfter,
                })
              : t('admin.stun.immunityTurnsOffEx')}
          </span>
        </label>
      </div>

      {/* Boss default stun resist */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.stun.bossDefaultTitle')}
        </div>
        <div
          data-testid="admin-stun-boss-summary-ex"
          className="text-[11px] text-amber-300 leading-snug"
        >
          {t('admin.stun.bossSummaryEx', {
            stacks: cfg.bossResist.default.maxStacks,
            cooldown: cfg.bossResist.default.cooldownTurns,
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.stun.maxStacksLabel')}
            </span>
            <AdminFieldHint
              testId="admin-hint-stun-maxStacks"
              text={t('admin.hint.stun.maxStacks')}
            />
            <input
              type="number"
              min={0}
              max={STUN_MAX_ADMIN_NUMBER}
              data-testid="admin-stun-default-stacks"
              value={cfg.bossResist.default.maxStacks}
              onChange={(e) =>
                updateDefaultBossField('maxStacks', e.target.value)
              }
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="admin-stun-default-stacks-ex"
              className="text-[11px] text-slate-400 leading-snug block"
            >
              {t('admin.stun.maxStacksEx', {
                stacks: cfg.bossResist.default.maxStacks,
                nextHit: cfg.bossResist.default.maxStacks + 1,
              })}
            </span>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.stun.cooldownTurnsLabel')}
            </span>
            <AdminFieldHint
              testId="admin-hint-stun-cooldownTurns"
              text={t('admin.hint.stun.cooldownTurns')}
            />
            <input
              type="number"
              min={0}
              max={STUN_MAX_ADMIN_NUMBER}
              data-testid="admin-stun-default-cooldown"
              value={cfg.bossResist.default.cooldownTurns}
              onChange={(e) =>
                updateDefaultBossField('cooldownTurns', e.target.value)
              }
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="admin-stun-default-cooldown-ex"
              className="text-[11px] text-slate-400 leading-snug block"
            >
              {t('admin.stun.cooldownTurnsEx', {
                cooldown: cfg.bossResist.default.cooldownTurns,
              })}
            </span>
          </label>
        </div>
      </div>

      {/* Per-boss overrides */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.stun.perBossTitle')}
        </div>
        <AdminFieldHint
          testId="admin-hint-stun-perBoss"
          text={t('admin.hint.stun.perBoss')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <label className="sm:col-span-5 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.stun.bossIdCol')}
            </span>
            <input
              type="text"
              data-testid="admin-stun-new-boss-id"
              value={newBossId}
              placeholder="guardian_boss"
              onChange={(e) => setNewBossId(e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
          </label>

          <label className="sm:col-span-2 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.stun.maxStacksShort')}
            </span>
            <input
              type="number"
              min={0}
              max={STUN_MAX_ADMIN_NUMBER}
              data-testid="admin-stun-new-boss-stacks"
              value={newMaxStacks}
              onChange={(e) => setNewMaxStacks(e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span className="text-[10px] text-slate-400 leading-snug block">
              {t('admin.stun.maxStacksEx', {
                stacks: clampInt(newMaxStacks) ?? cfg.bossResist.default.maxStacks,
                nextHit:
                  (clampInt(newMaxStacks) ?? cfg.bossResist.default.maxStacks) + 1,
              })}
            </span>
          </label>

          <label className="sm:col-span-2 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.stun.cooldownShort')}
            </span>
            <input
              type="number"
              min={0}
              max={STUN_MAX_ADMIN_NUMBER}
              data-testid="admin-stun-new-boss-cooldown"
              value={newCooldownTurns}
              onChange={(e) => setNewCooldownTurns(e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span className="text-[10px] text-slate-400 leading-snug block">
              {t('admin.stun.cooldownTurnsEx', {
                cooldown:
                  clampInt(newCooldownTurns) ??
                  cfg.bossResist.default.cooldownTurns,
              })}
            </span>
          </label>

          <div className="sm:col-span-3">
            <button
              type="button"
              data-testid="admin-stun-add-boss-btn"
              onClick={addBossOverride}
              disabled={!newBossId.trim()}
              className="w-full h-8 px-2.5 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              {t('admin.stun.addRowBtn')}
            </button>
          </div>
        </div>

        {overrideEntries.length === 0 ? (
          <div className="text-[11px] text-slate-400 italic">
            {t('admin.stun.perBossEmpty')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="space-y-2 min-w-[420px]">
              {overrideEntries.map(([bossId, rule]) => (
                <div
                  key={bossId}
                  data-testid={`admin-stun-boss-row-${bossId}`}
                  className="p-2 rounded border border-slate-800 bg-slate-900/60 grid grid-cols-12 gap-2 items-start"
                >
                  <div className="col-span-4 min-w-0">
                    <div className="text-xs font-mono text-slate-100 truncate">
                      {bossId}
                    </div>
                    <div className="text-[11px] text-amber-300 leading-snug mt-0.5">
                      {t('admin.stun.bossSummaryEx', {
                        stacks: rule.maxStacks,
                        cooldown: rule.cooldownTurns,
                      })}
                    </div>
                  </div>

                  <label className="col-span-3 space-y-0.5 block min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.stun.maxStacksShort')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={STUN_MAX_ADMIN_NUMBER}
                      data-testid={`admin-stun-boss-${bossId}-stacks`}
                      value={rule.maxStacks}
                      onChange={(e) =>
                        updateOverrideField(bossId, 'maxStacks', e.target.value)
                      }
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                    />
                    <span className="text-[10px] text-slate-400 leading-snug block">
                      {t('admin.stun.maxStacksEx', {
                        stacks: rule.maxStacks,
                        nextHit: rule.maxStacks + 1,
                      })}
                    </span>
                  </label>

                  <label className="col-span-3 space-y-0.5 block min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.stun.cooldownShort')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={STUN_MAX_ADMIN_NUMBER}
                      data-testid={`admin-stun-boss-${bossId}-cooldown`}
                      value={rule.cooldownTurns}
                      onChange={(e) =>
                        updateOverrideField(
                          bossId,
                          'cooldownTurns',
                          e.target.value
                        )
                      }
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                    />
                    <span className="text-[10px] text-slate-400 leading-snug block">
                      {t('admin.stun.cooldownTurnsEx', {
                        cooldown: rule.cooldownTurns,
                      })}
                    </span>
                  </label>

                  <div className="col-span-2 flex justify-end pt-4">
                    <button
                      type="button"
                      data-testid={`admin-stun-remove-${bossId}`}
                      onClick={() => removeBossOverride(bossId)}
                      className="h-8 px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      {t('admin.stun.removeRowBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
