import { CreditCard, RotateCcw } from 'lucide-react';
import {
  cloneValueCardShopConfig,
  DEFAULT_VALUE_CARD_SHOP_CONFIG,
  getValueCardPrice,
  getValueCardRatePct,
  sanitizeValueCardShopConfig,
} from '../../engine/valueCardShop';

const TIER_NUMBERS = [1, 2, 3, 4, 5] as const;
import { useI18n } from '../../i18n';
import type {
  AdminConfig,
  TierTuple5,
  ValueCardRangeTuple5,
  ValueCardShopConfig,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface ValueCardShopAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
}

export function ValueCardShopAdminBlock({
  adminConfig,
  adminUpdateConfig,
}: ValueCardShopAdminBlockProps) {
  const { lang, t } = useI18n();
  const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const cfg = sanitizeValueCardShopConfig(adminConfig.valueCardShop);

  const fmtPct = (v: number): string => v.toLocaleString(numberLocale);
  const fmtInt = (v: number): string => Math.round(v).toLocaleString(numberLocale);

  const updateCfg = (patch: Partial<ValueCardShopConfig>) => {
    adminUpdateConfig({
      valueCardShop: sanitizeValueCardShopConfig({
        ...cfg,
        ...patch,
      }),
    });
  };

  const handleRangeChange = (
    key: 'amountCredit' | 'amountWp',
    tierIdx: number,
    boundIdx: 0 | 1,
    raw: number
  ) => {
    if (!Number.isFinite(raw)) return;
    const clean = Math.max(0, Math.round(raw));
    const next = cfg[key].map((pair) => [...pair]) as ValueCardRangeTuple5;
    next[tierIdx][boundIdx] = clean;
    if (next[tierIdx][1] < next[tierIdx][0]) {
      if (boundIdx === 0) {
        next[tierIdx][1] = clean;
      } else {
        next[tierIdx][0] = clean;
      }
    }
    updateCfg({ [key]: next });
  };

  const handleExpPriceChange = (tierIdx: number, raw: number) => {
    if (!Number.isFinite(raw)) return;
    const next = [...cfg.expPriceWp] as TierTuple5;
    next[tierIdx] = Math.max(0, Math.round(raw));
    updateCfg({ expPriceWp: next });
  };

  const t1CrRate = fmtPct(getValueCardRatePct('credit', 1, cfg));
  const t1WpRate = fmtPct(getValueCardRatePct('wp', 1, cfg));
  const t3CrRate = fmtPct(getValueCardRatePct('credit', 3, cfg));
  const t3WpRate = fmtPct(getValueCardRatePct('wp', 3, cfg));
  const t5CrRate = fmtPct(getValueCardRatePct('credit', 5, cfg));
  const t5WpRate = fmtPct(getValueCardRatePct('wp', 5, cfg));

  const expT2Wp = getValueCardPrice('wp', 'exp', 2, cfg, adminConfig) ?? 0;
  const expT2Cr = getValueCardPrice('credit', 'exp', 2, cfg, adminConfig) ?? 0;
  const creditT3Wp =
    getValueCardPrice('wp', 'credit', 3, cfg, adminConfig) ?? 0;

  return (
    <div
      data-testid="admin-value-card-shop-block"
      className="p-3.5 rounded-lg border border-slate-800 bg-[#0D1422] space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <CreditCard
            className="w-3.5 h-3.5 text-amber-400 shrink-0"
            aria-hidden="true"
          />
          <span>{t('admin.valueCardShop.headerNote')}</span>
        </div>
        <button
          type="button"
          data-testid="admin-value-card-shop-reset"
          onClick={() =>
            adminUpdateConfig({
              valueCardShop: cloneValueCardShopConfig(
                DEFAULT_VALUE_CARD_SHOP_CONFIG
              ),
            })
          }
          className="h-9 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>{t('admin.valueCardShop.reset')}</span>
        </button>
      </div>

      {/* Master switch */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            data-testid="admin-value-card-shop-enabled"
            checked={cfg.enabled}
            onChange={(e) => updateCfg({ enabled: e.target.checked })}
            className="h-4 w-4 accent-amber-500"
          />
          <span className="text-xs font-semibold text-slate-200">
            {t('admin.valueCardShop.enabled.title')}
          </span>
        </label>
        <AdminFieldHint
          testId="admin-hint-value-card-shop-enabled"
          text={t('admin.valueCardShop.enabled.hint')}
        />
      </div>

      {/* Shop toggles + Rate formula */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-2.5 rounded border border-amber-500/30 bg-slate-950/60 space-y-2">
          <div className="text-xs font-semibold text-amber-300">
            {t('admin.valueCardShop.creditShopTitle')}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                data-testid="admin-value-card-credit-sellsExp"
                checked={cfg.creditShop.sellsExp}
                onChange={(e) =>
                  updateCfg({
                    creditShop: {
                      ...cfg.creditShop,
                      sellsExp: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-amber-500"
              />
              <span>{t('admin.valueCardShop.sellsExp')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                data-testid="admin-value-card-credit-sellsCredit"
                checked={cfg.creditShop.sellsCredit}
                onChange={(e) =>
                  updateCfg({
                    creditShop: {
                      ...cfg.creditShop,
                      sellsCredit: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-amber-500"
              />
              <span>{t('admin.valueCardShop.sellsCredit')}</span>
            </label>
          </div>
          <AdminFieldHint text={t('admin.valueCardShop.sellsHint')} />
        </div>

        <div className="p-2.5 rounded border border-purple-500/30 bg-slate-950/60 space-y-2">
          <div className="text-xs font-semibold text-purple-300">
            {t('admin.valueCardShop.wpShopTitle')}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                data-testid="admin-value-card-wp-sellsExp"
                checked={cfg.wpShop.sellsExp}
                onChange={(e) =>
                  updateCfg({
                    wpShop: {
                      ...cfg.wpShop,
                      sellsExp: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-purple-500"
              />
              <span>{t('admin.valueCardShop.sellsExp')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                data-testid="admin-value-card-wp-sellsCredit"
                checked={cfg.wpShop.sellsCredit}
                onChange={(e) =>
                  updateCfg({
                    wpShop: {
                      ...cfg.wpShop,
                      sellsCredit: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-purple-500"
              />
              <span>{t('admin.valueCardShop.sellsCredit')}</span>
            </label>
          </div>
          <AdminFieldHint text={t('admin.valueCardShop.sellsHint')} />
        </div>
      </div>

      {/* Rate parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.valueCardShop.baseRatePct.title')}
          </span>
          <AdminFieldHint text={t('admin.valueCardShop.baseRatePct.hint')} />
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            data-testid="admin-value-card-baseRatePct"
            value={cfg.creditShop.baseRatePct}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              updateCfg({
                creditShop: {
                  ...cfg.creditShop,
                  baseRatePct: Math.max(0, Math.min(100, raw)),
                },
              });
            }}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <p
            data-testid="admin-value-card-baseRatePct-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.rateTierExample', {
              tier: 1,
              crRate: t1CrRate,
              wpRate: t1WpRate,
            })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.valueCardShop.stepFactor.title')}
          </span>
          <AdminFieldHint text={t('admin.valueCardShop.stepFactor.hint')} />
          <input
            type="number"
            min={0}
            step={0.05}
            data-testid="admin-value-card-stepFactor"
            value={cfg.creditShop.stepFactor}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              updateCfg({
                creditShop: {
                  ...cfg.creditShop,
                  stepFactor: Math.max(0, raw),
                },
              });
            }}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <p
            data-testid="admin-value-card-stepFactor-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.rateExample', {
              crRate: t3CrRate,
              wpRate: t3WpRate,
            })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.valueCardShop.minRatePct.title')}
          </span>
          <AdminFieldHint text={t('admin.valueCardShop.minRatePct.hint')} />
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            data-testid="admin-value-card-minRatePct"
            value={cfg.creditShop.minRatePct}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              updateCfg({
                creditShop: {
                  ...cfg.creditShop,
                  minRatePct: Math.max(0, Math.min(100, raw)),
                },
              });
            }}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <p
            data-testid="admin-value-card-minRatePct-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.rateTierExample', {
              tier: 5,
              crRate: t5CrRate,
              wpRate: t5WpRate,
            })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.valueCardShop.rateMult.title')}
          </span>
          <AdminFieldHint text={t('admin.valueCardShop.rateMult.hint')} />
          <input
            type="number"
            min={0}
            step={0.1}
            data-testid="admin-value-card-rateMult"
            value={cfg.wpShop.rateMult}
            onChange={(e) => {
              const raw = Number(e.target.value);
              if (!Number.isFinite(raw)) return;
              updateCfg({
                wpShop: {
                  ...cfg.wpShop,
                  rateMult: Math.max(0, raw),
                },
              });
            }}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <p
            data-testid="admin-value-card-rateMult-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.rateExample', {
              crRate: t3CrRate,
              wpRate: t3WpRate,
            })}
          </p>
        </label>
      </div>

      {/* Stock Ranges: Credit & WP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-2.5 rounded border border-amber-500/25 bg-slate-950/60 space-y-2">
          <div className="text-xs font-semibold text-amber-300">
            {t('admin.valueCardShop.amountCreditTitle')}
          </div>
          <AdminFieldHint text={t('admin.valueCardShop.amountCreditHint')} />
          <div className="space-y-1.5">
            {TIER_NUMBERS.map((tier, idx) => (
              <div
                key={`credit-${tier}`}
                className="grid grid-cols-[40px_1fr_1fr] items-center gap-2 text-xs"
              >
                <span className="font-mono-nums text-amber-200 font-semibold">
                  T{tier}
                </span>
                <label className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {t('admin.valueCardShop.minLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-value-card-amountCredit-t${tier}-min`}
                    value={cfg.amountCredit[idx][0]}
                    onChange={(e) =>
                      handleRangeChange(
                        'amountCredit',
                        idx,
                        0,
                        Number(e.target.value)
                      )
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
                <label className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {t('admin.valueCardShop.maxLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-value-card-amountCredit-t${tier}-max`}
                    value={cfg.amountCredit[idx][1]}
                    onChange={(e) =>
                      handleRangeChange(
                        'amountCredit',
                        idx,
                        1,
                        Number(e.target.value)
                      )
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
              </div>
            ))}
          </div>
          <p
            data-testid="admin-value-card-amountCredit-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.amountExample', {
              min: cfg.amountCredit[2][0],
              max: cfg.amountCredit[2][1],
            })}
          </p>
        </div>

        <div className="p-2.5 rounded border border-purple-500/25 bg-slate-950/60 space-y-2">
          <div className="text-xs font-semibold text-purple-300">
            {t('admin.valueCardShop.amountWpTitle')}
          </div>
          <AdminFieldHint text={t('admin.valueCardShop.amountWpHint')} />
          <div className="space-y-1.5">
            {TIER_NUMBERS.map((tier, idx) => (
              <div
                key={`wp-${tier}`}
                className="grid grid-cols-[40px_1fr_1fr] items-center gap-2 text-xs"
              >
                <span className="font-mono-nums text-purple-200 font-semibold">
                  T{tier}
                </span>
                <label className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {t('admin.valueCardShop.minLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-value-card-amountWp-t${tier}-min`}
                    value={cfg.amountWp[idx][0]}
                    onChange={(e) =>
                      handleRangeChange(
                        'amountWp',
                        idx,
                        0,
                        Number(e.target.value)
                      )
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
                <label className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {t('admin.valueCardShop.maxLabel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-value-card-amountWp-t${tier}-max`}
                    value={cfg.amountWp[idx][1]}
                    onChange={(e) =>
                      handleRangeChange(
                        'amountWp',
                        idx,
                        1,
                        Number(e.target.value)
                      )
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
              </div>
            ))}
          </div>
          <p
            data-testid="admin-value-card-amountWp-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.amountExample', {
              min: cfg.amountWp[2][0],
              max: cfg.amountWp[2][1],
            })}
          </p>
        </div>
      </div>

      {/* Pricing fields */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-3">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.valueCardShop.pricingTitle')}
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-300">
            {t('admin.valueCardShop.expPriceWpTitle')}
          </div>
          <AdminFieldHint text={t('admin.valueCardShop.expPriceWpHint')} />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            {TIER_NUMBERS.map((tier, idx) => (
              <label key={`exp-price-${tier}`} className="space-y-1 block">
                <span className="text-[11px] font-mono-nums text-slate-400 block">
                  T{tier} (WP)
                </span>
                <input
                  type="number"
                  min={0}
                  data-testid={`admin-value-card-expPriceWp-t${tier}`}
                  value={cfg.expPriceWp[idx]}
                  onChange={(e) =>
                    handleExpPriceChange(idx, Number(e.target.value))
                  }
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                />
              </label>
            ))}
          </div>
          <p
            data-testid="admin-value-card-expPriceWp-example"
            className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
          >
            {t('admin.valueCardShop.expPriceExample', {
              wp: fmtInt(expT2Wp),
              cr: fmtInt(expT2Cr),
            })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.valueCardShop.creditPerWp.title')}
            </span>
            <AdminFieldHint text={t('admin.valueCardShop.creditPerWp.hint')} />
            <input
              type="number"
              min={1}
              data-testid="admin-value-card-creditPerWp"
              value={cfg.creditPerWp}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (!Number.isFinite(raw)) return;
                updateCfg({ creditPerWp: Math.max(1, Math.round(raw)) });
              }}
              className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <p
              data-testid="admin-value-card-creditPerWp-example"
              className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
            >
              {t('admin.valueCardShop.creditPerWp.example', {
                wp: fmtInt(expT2Wp),
                cr: fmtInt(expT2Cr),
              })}
            </p>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.valueCardShop.creditCardPremiumPct.title')}
            </span>
            <AdminFieldHint
              text={t('admin.valueCardShop.creditCardPremiumPct.hint')}
            />
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              data-testid="admin-value-card-creditCardPremiumPct"
              value={cfg.creditCardPremiumPct}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (!Number.isFinite(raw)) return;
                updateCfg({
                  creditCardPremiumPct: Math.max(0, Math.min(100, raw)),
                });
              }}
              className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <p
              data-testid="admin-value-card-creditCardPremiumPct-example"
              className="text-[11px] font-mono-nums text-emerald-300 pt-0.5"
            >
              {t('admin.valueCardShop.creditCardPremiumPct.example', {
                wp: fmtInt(creditT3Wp),
              })}
            </p>
          </label>
        </div>
      </div>
    </div>
  );
}
