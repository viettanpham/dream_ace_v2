import { ALL_BASE_TYPES } from '../../engine/baseTypes';
import {
  DEFAULT_FORCE_COMMIT_CONFIG,
  sanitizeForceCommitConfig,
  sanitizeForceCommitMusterConfig,
} from '../../engine/forceCommit';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AssaultSizeRule, BaseType, ForceCommitMusterConfig } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export function MusterAdminBlock() {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const fcCfg = sanitizeForceCommitConfig(
    adminConfig.forceCommit ?? DEFAULT_FORCE_COMMIT_CONFIG,
  );
  const musterCfg = sanitizeForceCommitMusterConfig(fcCfg.muster);

  const commit = (patch: Partial<ForceCommitMusterConfig>) => {
    const nextMuster = sanitizeForceCommitMusterConfig({
      ...musterCfg,
      ...patch,
    });
    adminUpdateConfig({
      forceCommit: {
        ...fcCfg,
        muster: nextMuster,
      },
    });
  };

  const toggleBigBaseType = (bt: BaseType) => {
    const set = new Set<BaseType>(musterCfg.bigBaseTypes);
    if (set.has(bt)) set.delete(bt);
    else set.add(bt);
    commit({ bigBaseTypes: Array.from(set) });
  };

  const exampleAlly = Math.ceil((20 * musterCfg.assaultAllyPct) / 100);

  return (
    <div
      data-testid="admin-muster-block"
      className="space-y-3 text-xs text-slate-200 min-w-0"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded border border-slate-800 bg-slate-950/70 cursor-pointer min-w-0">
          <span className="font-semibold text-slate-100 break-words">
            {t('admin.muster.switch')}
          </span>
          <input
            type="checkbox"
            data-testid="admin-muster-dialog-on"
            checked={musterCfg.dialogOn}
            onChange={(e) => commit({ dialogOn: e.target.checked })}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <label className="min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded border border-slate-800 bg-slate-950/70 cursor-pointer min-w-0">
          <span className="font-semibold text-slate-100 break-words">
            {t('admin.muster.applyEnemySwitch')}
          </span>
          <input
            type="checkbox"
            data-testid="admin-muster-apply-enemy"
            checked={musterCfg.applyToEnemyAttack}
            onChange={(e) => commit({ applyToEnemyAttack: e.target.checked })}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>
      </div>

      {/* Rules A / B / C */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 min-w-0">
        <div className="text-xs font-bold text-amber-300">
          {t('admin.muster.ruleLabel')}
        </div>
        {(['A', 'B', 'C'] as AssaultSizeRule[]).map((rule) => (
          <label
            key={rule}
            className="min-h-[40px] p-2 rounded border border-slate-800 bg-slate-900/60 flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <input
              type="radio"
              name="admin-muster-rule"
              data-testid={`admin-muster-rule-${rule}`}
              checked={musterCfg.assaultRule === rule}
              onChange={() => commit({ assaultRule: rule })}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
            <span className="text-xs text-slate-100 break-words">
              {rule === 'A'
                ? t('admin.muster.ruleA')
                : rule === 'B'
                  ? t('admin.muster.ruleB')
                  : t('admin.muster.ruleC')}
            </span>
          </label>
        ))}
      </div>

      {/* Pct vs enemy */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-1.5 min-w-0">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-sky-300 block">
            {t('admin.muster.pctLabel')}
          </span>
          <input
            type="number"
            min={10}
            max={500}
            data-testid="admin-muster-pct"
            value={musterCfg.assaultAllyPct}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (!Number.isFinite(val)) return;
              commit({ assaultAllyPct: val });
            }}
            className="w-full sm:w-40 h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
          />
        </label>
        <div className="text-[11px] font-mono-nums text-emerald-300">
          {t('admin.muster.pctEx', { n: exampleAlly })}
        </div>
        <AdminFieldHint
          testId="admin-hint-muster-pct"
          text={t('admin.muster.desc')}
        />
      </div>

      {/* Big Base Types */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 min-w-0">
        <div className="text-xs font-bold text-slate-200">
          {t('admin.muster.bigTypesLabel')}
        </div>
        <div className="flex flex-wrap gap-2 min-w-0">
          {ALL_BASE_TYPES.map((bt) => {
            const active = musterCfg.bigBaseTypes.includes(bt);
            return (
              <label
                key={bt}
                className={`min-h-[36px] px-2.5 rounded border inline-flex items-center gap-1.5 text-[11px] cursor-pointer ${
                  active
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleBigBaseType(bt)}
                  className="w-3.5 h-3.5 accent-amber-500 shrink-0"
                />
                <span>{t(`map.baseType.${bt}` as TranslationKey)}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
