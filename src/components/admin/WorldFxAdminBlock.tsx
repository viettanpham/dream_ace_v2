import type {
  AdminConfig,
  WorldFxConfig,
  WorldFxEffects,
  WorldFxRowConfig,
} from '../../types/game';
import {
  cloneWorldFxConfig,
  DEFAULT_WORLD_FX_CONFIG,
  formatWorldFxEffectLines,
  sanitizeWorldFxConfig,
} from '../../engine/worldFx';
import { useI18n } from '../../i18n';

export interface WorldFxAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

const EFFECT_FIELDS: ReadonlyArray<{
  key: keyof WorldFxEffects;
  labelVi: string;
  labelEn: string;
  unit: string;
}> = [
  { key: 'maxShieldPct', labelVi: 'Khiên tối đa (%)', labelEn: 'Max shield (%)', unit: '%' },
  { key: 'spRegenPct', labelVi: 'Hồi SP (%)', labelEn: 'SP regen (%)', unit: '%' },
  { key: 'shieldRegenPct', labelVi: 'Hồi khiên (%)', labelEn: 'Shield regen (%)', unit: '%' },
  { key: 'battleStartHpPct', labelVi: 'HP đầu trận (%)', labelEn: 'Battle start HP (%)', unit: '%' },
  { key: 'baseSiegeHpPerDayPct', labelVi: 'HP công thành/ngày (%)', labelEn: 'Base siege HP/day (%)', unit: '%/d' },
  { key: 'nmOutputPct', labelVi: 'Khai thác NM (%)', labelEn: 'NM mining (%)', unit: '%' },
  { key: 'critRatePct', labelVi: 'Chí mạng (%)', labelEn: 'Crit rate (%)', unit: '%' },
  { key: 'stealthEvaPct', labelVi: 'Né tàng hình (%)', labelEn: 'Stealth EVA (%)', unit: '%' },
  { key: 'intelLevelDelta', labelVi: 'Tình báo căn cứ (cấp)', labelEn: 'Base intel (levels)', unit: 'lv' },
  { key: 'damagePct', labelVi: 'Sát thương (%)', labelEn: 'Damage (%)', unit: '%' },
  { key: 'evaPct', labelVi: 'Né tránh (%)', labelEn: 'EVA (%)', unit: '%' },
  { key: 'supplyDecayPct', labelVi: 'Hao tiếp tế (%)', labelEn: 'Supply decay (%)', unit: '%' },
  { key: 'pirateChancePct', labelVi: 'Tỉ lệ cướp biển (%)', labelEn: 'Pirate chance (%)', unit: '%' },
];

export function WorldFxAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: WorldFxAdminBlockProps) {
  const { lang, t } = useI18n();
  const cfg = sanitizeWorldFxConfig(adminConfig.worldFx);

  const commit = (next: WorldFxConfig, msg?: string) => {
    adminUpdateConfig({ worldFx: sanitizeWorldFxConfig(next) });
    if (msg && onFlash) onFlash(msg);
  };

  const updateRow = (rowId: string, patch: Partial<WorldFxRowConfig>) => {
    const nextRows = cfg.rows.map((r) =>
      r.id === rowId ? { ...r, ...patch } : r
    );
    commit({ ...cfg, rows: nextRows });
  };

  const updateRowEffect = (
    rowId: string,
    key: keyof WorldFxEffects,
    rawVal: string
  ) => {
    const parsed = Number(rawVal);
    const val = Number.isFinite(parsed) ? parsed : 0;
    const nextRows = cfg.rows.map((r) => {
      if (r.id !== rowId) return r;
      const nextEffects: WorldFxEffects = { ...r.effects };
      if (val === 0) {
        delete nextEffects[key];
      } else {
        nextEffects[key] = val;
      }
      return { ...r, effects: nextEffects };
    });
    commit({ ...cfg, rows: nextRows });
  };

  const totalWeight = cfg.rows.reduce(
    (sum, r) => sum + (r.enabled && r.weight > 0 ? r.weight : 0),
    0
  );
  const avgDaysBetween =
    cfg.chancePctPerDay > 0
      ? (100 / cfg.chancePctPerDay).toFixed(1)
      : '∞';

  return (
    <div data-testid="admin-world-fx-block" className="space-y-4 min-w-0">
      {/* Top global settings */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <label className="inline-flex items-center gap-2 text-sm text-slate-100 font-medium cursor-pointer min-h-[44px] sm:min-h-[32px]">
            <input
              type="checkbox"
              data-testid="admin-world-fx-enabled"
              checked={cfg.enabled}
              onChange={(e) => commit({ ...cfg, enabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            <span>{t('worldFx.admin.enabled')}</span>
          </label>
          <button
            type="button"
            data-testid="admin-world-fx-reset"
            onClick={() =>
              commit(
                cloneWorldFxConfig(DEFAULT_WORLD_FX_CONFIG),
                t('worldFx.admin.resetDone')
              )
            }
            className="min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
          >
            {t('worldFx.admin.resetBtn')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="block text-xs text-slate-300 font-medium">
              {t('worldFx.admin.chancePctPerDay')}
            </label>
            <input
              type="number"
              step="1"
              min="0"
              max="100"
              data-testid="admin-world-fx-chance"
              value={cfg.chancePctPerDay}
              onChange={(e) =>
                commit({
                  ...cfg,
                  chancePctPerDay: Math.max(
                    0,
                    Math.min(100, Number(e.target.value) || 0)
                  ),
                })
              }
              className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
            />
            <p className="text-[11px] text-slate-400 break-words">
              {t('worldFx.admin.chanceExample', {
                pct: cfg.chancePctPerDay,
                avg: avgDaysBetween,
              })}
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="block text-xs text-slate-300 font-medium">
              {t('worldFx.admin.maxActive')}
            </label>
            <input
              type="number"
              step="1"
              min="0"
              data-testid="admin-world-fx-max-active"
              value={cfg.maxActive}
              onChange={(e) =>
                commit({
                  ...cfg,
                  maxActive: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                })
              }
              className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
            />
            <p className="text-[11px] text-slate-400 break-words">
              {cfg.maxActive === 0
                ? t('worldFx.admin.maxActiveUnlimited')
                : t('worldFx.admin.maxActiveExample', { n: cfg.maxActive })}
            </p>
          </div>
        </div>
      </div>

      {/* Per-phenomenon catalog rows */}
      <div className="space-y-3 min-w-0">
        {cfg.rows.map((row) => {
          const sharePct =
            row.enabled && totalWeight > 0
              ? ((row.weight / totalWeight) * 100).toFixed(1)
              : '0';
          const previewLines = formatWorldFxEffectLines(row.effects, lang);
          const relevantKeys = EFFECT_FIELDS.filter(
            (f) =>
              row.effects[f.key] !== undefined ||
              DEFAULT_WORLD_FX_CONFIG.rows.find((d) => d.id === row.id)?.effects[
                f.key
              ] !== undefined
          );

          return (
            <div
              key={row.id}
              data-testid={`admin-world-fx-row-${row.id}`}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100 cursor-pointer min-h-[44px] sm:min-h-[32px]">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) =>
                      updateRow(row.id, { enabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-cyan-400"
                  />
                  <span>
                    {lang === 'en' ? row.nameEn || row.nameVi : row.nameVi}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    ({row.id})
                  </span>
                </label>
                <span className="text-xs text-cyan-300 font-mono-nums">
                  {t('worldFx.admin.weightShare', { pct: sharePct })}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                <div className="space-y-1 min-w-0">
                  <label className="block text-[11px] text-slate-400">
                    {t('worldFx.admin.weight')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={row.weight}
                    onChange={(e) =>
                      updateRow(row.id, {
                        weight: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono-nums text-slate-100"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <label className="block text-[11px] text-slate-400">
                    {t('worldFx.admin.durationDays')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.durationDays}
                    onChange={(e) =>
                      updateRow(row.id, {
                        durationDays: Math.max(
                          1,
                          Math.floor(Number(e.target.value) || 1)
                        ),
                      })
                    }
                    className="w-full min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono-nums text-slate-100"
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <label className="block text-[11px] text-slate-400">
                    {t('worldFx.admin.radiusHops')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={row.radiusHops}
                    onChange={(e) =>
                      updateRow(row.id, {
                        radiusHops: Math.max(
                          0,
                          Math.floor(Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="w-full min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono-nums text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0">
                {relevantKeys.map((field) => (
                  <div key={field.key} className="space-y-1 min-w-0">
                    <label className="block text-[11px] text-slate-400">
                      {lang === 'en' ? field.labelEn : field.labelVi}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={row.effects[field.key] ?? 0}
                      onChange={(e) =>
                        updateRowEffect(row.id, field.key, e.target.value)
                      }
                      className="w-full min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono-nums text-slate-100"
                    />
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-300 break-words">
                {t('worldFx.admin.livePreview', {
                  name: lang === 'en' ? row.nameEn || row.nameVi : row.nameVi,
                  effects: previewLines.join(' · ') || '—',
                  days: row.durationDays,
                  hops: row.radiusHops,
                })}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
