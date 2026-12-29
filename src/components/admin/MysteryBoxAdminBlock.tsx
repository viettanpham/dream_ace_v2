import { useMemo, useState } from 'react';
import { Gift, Plus } from 'lucide-react';
import {
  DEFAULT_MYSTERY_BOXES_CONFIG,
  MYSTERY_BOX_CONTENT_IDS,
  MYSTERY_BOX_CONTENT_LABELS,
  MYSTERY_BOX_GRADE_IDS,
  MYSTERY_BOX_GRADE_LABELS,
  cloneMysteryBoxesConfig,
  DEFAULT_NANO_BOX_TIER_RANGES,
  getMysteryBoxName,
  makeDefaultMysteryBoxId,
  sanitizeMysteryBoxesConfig,
} from '../../data/mysteryBoxes';
import { getCardTierValue, sanitizeCardTiersConfig } from '../../engine/cardTiers';
import { makeCardId } from '../../engine/starterEvent';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  MysteryBoxContentId,
  MysteryBoxGradeId,
  MysteryBoxRow,
  MysteryBoxesConfig,
} from '../../types/game';
import { NumberTextInput } from '../NumberTextInput';
import { AdminFieldHint } from './AdminFieldHint';

export interface MysteryBoxAdminBlockProps {
  onFlash?: (msg: string) => void;
}

const TIERS = [1, 2, 3, 4, 5] as const;

function weightsToInput(weights: Record<number, number>): string {
  return TIERS.map((t) => String(weights[t] ?? 0)).join(',');
}

function parseWeightsInput(raw: string): Record<number, number> | null {
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const out: Record<number, number> = {};
  for (let i = 0; i < Math.min(5, parts.length); i++) {
    const n = Number(parts[i]);
    if (!Number.isFinite(n) || n < 0) return null;
    if (n > 0) out[i + 1] = n;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function MysteryBoxAdminBlock({ onFlash }: MysteryBoxAdminBlockProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const adminGrantBoxItem = useGameStore((s) => s.adminGrantBoxItem);

  const cfg = useMemo(
    () =>
      sanitizeMysteryBoxesConfig(
        adminConfig.mysteryBoxes ?? DEFAULT_MYSTERY_BOXES_CONFIG,
      ),
    [adminConfig.mysteryBoxes],
  );
  const cardTiersCfg = useMemo(
    () => sanitizeCardTiersConfig(adminConfig.cardTiers),
    [adminConfig.cardTiers],
  );

  const giveOptions = useMemo(() => {
    const opts: Array<{ id: string; label: string }> = cfg.rows.map((r) => ({
      id: r.id,
      label: getMysteryBoxName(r, cfg, lang),
    }));
    for (const tier of TIERS) {
      const wpVal = getCardTierValue('wp', tier, cardTiersCfg);
      const id = makeCardId('wp', wpVal);
      opts.push({
        id,
        label: `${t('admin.mysteryBox.starterWarCard')} T${tier} (${wpVal.toLocaleString()} WP)`,
      });
    }
    return opts;
  }, [cfg, cardTiersCfg, lang, t]);

  const [giveItemId, setGiveItemId] = useState<string>(
    () => giveOptions[0]?.id ?? 'hom_vat_tu_bi_an_thuong',
  );
  const [giveQty, setGiveQty] = useState<number>(1);
  const [giveResult, setGiveResult] = useState<string | null>(null);

  const commit = (next: MysteryBoxesConfig) => {
    adminUpdateConfig({ mysteryBoxes: sanitizeMysteryBoxesConfig(next) });
  };

  const updateGrade = (
    grade: MysteryBoxGradeId,
    updater: (g: MysteryBoxesConfig['grades'][MysteryBoxGradeId]) => void,
  ) => {
    const next = cloneMysteryBoxesConfig(cfg);
    updater(next.grades[grade]);
    commit(next);
  };

  const updateRow = (idx: number, updater: (r: MysteryBoxRow) => void) => {
    const next = cloneMysteryBoxesConfig(cfg);
    const target = next.rows[idx];
    if (!target) return;
    updater(target);
    commit(next);
  };

  const handleAddBox = () => {
    const next = cloneMysteryBoxesConfig(cfg);
    const baseGrade: MysteryBoxGradeId = 'thuong';
    const baseContent: MysteryBoxContentId = 'vat_tu';
    let id = makeDefaultMysteryBoxId(baseContent, baseGrade);
    let suffix = 2;
    const ids = new Set(next.rows.map((r) => r.id));
    while (ids.has(id)) {
      id = `${makeDefaultMysteryBoxId(baseContent, baseGrade)}_${suffix}`;
      suffix += 1;
    }
    next.rows.push({
      id,
      grade: baseGrade,
      content: baseContent,
      enabled: true,
      wpShop: { sell: false, priceWp: 100, ratePct: 10, stockMin: 1, stockMax: 2 },
    });
    commit(next);
  };

  const handleGive = () => {
    const effectiveId = giveOptions.some((o) => o.id === giveItemId)
      ? giveItemId
      : giveOptions[0]?.id ?? '';
    if (!effectiveId) return;
    const qty = Math.max(1, Math.floor(giveQty || 1));
    const res = adminGrantBoxItem(effectiveId, qty);
    if (res.ok && res.added > 0) {
      const label =
        giveOptions.find((o) => o.id === effectiveId)?.label ?? effectiveId;
      const msg = t('admin.mysteryBox.giveDone', { qty: res.added, name: label });
      setGiveResult(msg);
      onFlash?.(msg);
    }
  };

  return (
    <div
      data-testid="admin-mystery-box-block"
      className="space-y-3 text-xs text-slate-200 min-w-0"
    >
      {/* Enable + Overflow */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded border border-slate-800 bg-slate-950/70 cursor-pointer min-w-0">
          <span className="font-semibold text-slate-100 break-words">
            {t('admin.mysteryBox.switch')}
          </span>
          <input
            type="checkbox"
            data-testid="admin-mystery-box-enabled"
            checked={cfg.enabled}
            onChange={(e) => {
              const next = cloneMysteryBoxesConfig(cfg);
              next.enabled = e.target.checked;
              commit(next);
            }}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-1.5 min-w-0">
          <div className="text-[11px] font-semibold text-slate-300">
            {t('admin.mysteryBox.overflowTitle')}
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer min-h-[32px]">
              <input
                type="radio"
                name="mystery-box-overflow"
                data-testid="admin-mystery-box-overflow-sell"
                checked={cfg.overflow === 'sell'}
                onChange={() => {
                  const next = cloneMysteryBoxesConfig(cfg);
                  next.overflow = 'sell';
                  commit(next);
                }}
                className="w-4 h-4 accent-amber-500"
              />
              <span>{t('admin.mysteryBox.overflowSell')}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer min-h-[32px]">
              <input
                type="radio"
                name="mystery-box-overflow"
                data-testid="admin-mystery-box-overflow-lost"
                checked={cfg.overflow === 'lost'}
                onChange={() => {
                  const next = cloneMysteryBoxesConfig(cfg);
                  next.overflow = 'lost';
                  commit(next);
                }}
                className="w-4 h-4 accent-amber-500"
              />
              <span>{t('admin.mysteryBox.overflowDrop')}</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4 Grades */}
      <div className="space-y-2 min-w-0">
        <div className="text-xs font-bold text-amber-300">
          {t('admin.mysteryBox.gradesTitle')}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 min-w-0">
          {MYSTERY_BOX_GRADE_IDS.map((gradeId) => {
            const g = cfg.grades[gradeId];
            return (
              <div
                key={gradeId}
                data-testid={`admin-mystery-grade-${gradeId}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 min-w-0"
              >
                <div className="font-bold text-slate-100">
                  {MYSTERY_BOX_GRADE_LABELS[gradeId][lang]}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0">
                  <label className="space-y-1 min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.mysteryBox.jackpotPct')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      data-testid={`admin-mystery-grade-pct-${gradeId}`}
                      value={g.jackpotPct}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateGrade(gradeId, (gr) => {
                          gr.jackpotPct = val;
                        });
                      }}
                      className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </label>
                  <label className="space-y-1 min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.mysteryBox.amountRange')} (min)
                    </span>
                    <input
                      type="number"
                      min={0}
                      data-testid={`admin-mystery-grade-min-${gradeId}`}
                      value={g.amountMin}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateGrade(gradeId, (gr) => {
                          gr.amountMin = val;
                        });
                      }}
                      className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </label>
                  <label className="space-y-1 min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.mysteryBox.amountRange')} (max)
                    </span>
                    <input
                      type="number"
                      min={0}
                      data-testid={`admin-mystery-grade-max-${gradeId}`}
                      value={g.amountMax}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateGrade(gradeId, (gr) => {
                          gr.amountMax = val;
                        });
                      }}
                      className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  <label className="space-y-1 min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.mysteryBox.normalWeights')}
                    </span>
                    <input
                      type="text"
                      defaultValue={weightsToInput(g.normalTierWeights)}
                      onBlur={(e) => {
                        const parsed = parseWeightsInput(e.target.value);
                        if (!parsed) return;
                        updateGrade(gradeId, (gr) => {
                          gr.normalTierWeights = parsed;
                        });
                      }}
                      className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </label>
                  <label className="space-y-1 min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.mysteryBox.highWeights')}
                    </span>
                    <input
                      type="text"
                      defaultValue={weightsToInput(g.jackpotTierWeights)}
                      onBlur={(e) => {
                        const parsed = parseWeightsInput(e.target.value);
                        if (!parsed) return;
                        updateGrade(gradeId, (gr) => {
                          gr.jackpotTierWeights = parsed;
                        });
                      }}
                      className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </label>
                </div>
                <div className="text-[11px] text-sky-300 font-mono-nums leading-snug">
                  {t('admin.mysteryBox.liveEx', {
                    pct: g.jackpotPct,
                    min: g.amountMin,
                    max: g.amountMax,
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <AdminFieldHint
          testId="admin-hint-mysteryBox-grades"
          text={t('admin.mysteryBox.desc')}
        />
      </div>

      {/* Nano box tier amount ranges (T1-T5 NM) */}
      <div className="space-y-2 min-w-0">
        <div className="text-xs font-bold text-cyan-300">
          {t('admin.mysteryBox.nanoRangeTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
          {[1, 2, 3, 4, 5].map((tier) => {
            const range =
              cfg.nanoTierRanges?.[tier] ?? DEFAULT_NANO_BOX_TIER_RANGES[tier];
            return (
              <div
                key={`nano-t${tier}`}
                data-testid={`admin-mystery-box-nano-t${tier}`}
                className="rounded border border-slate-800 bg-slate-950/60 p-2 space-y-1.5 min-w-0"
              >
                <div className="text-[11px] font-semibold text-slate-200">
                  {t('admin.mysteryBox.nanoTierLabel', { tier })}
                </div>
                <div className="flex items-center gap-1.5">
                  <NumberTextInput
                    data-testid={`admin-mystery-box-nano-t${tier}-min`}
                    value={range.min}
                    min={0}
                    max={999_999_999}
                    onChange={(val) => {
                      if (val === null) return;
                      const next = cloneMysteryBoxesConfig(cfg);
                      next.nanoTierRanges = next.nanoTierRanges ?? {};
                      const prev =
                        next.nanoTierRanges[tier] ??
                        DEFAULT_NANO_BOX_TIER_RANGES[tier];
                      next.nanoTierRanges[tier] = {
                        min: Math.max(0, Math.floor(val)),
                        max: Math.max(Math.floor(val), prev.max),
                      };
                      commit(next);
                    }}
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                  />
                  <span className="text-slate-500 text-xs">~</span>
                  <NumberTextInput
                    data-testid={`admin-mystery-box-nano-t${tier}-max`}
                    value={range.max}
                    min={0}
                    max={999_999_999}
                    onChange={(val) => {
                      if (val === null) return;
                      const next = cloneMysteryBoxesConfig(cfg);
                      next.nanoTierRanges = next.nanoTierRanges ?? {};
                      const prev =
                        next.nanoTierRanges[tier] ??
                        DEFAULT_NANO_BOX_TIER_RANGES[tier];
                      next.nanoTierRanges[tier] = {
                        min: prev.min,
                        max: Math.max(prev.min, Math.floor(val)),
                      };
                      commit(next);
                    }}
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <AdminFieldHint
          testId="admin-hint-mysteryBox-nano-ranges"
          text={t('admin.mysteryBox.nanoRangeHint')}
        />
      </div>

      {/* Box List */}
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-300">
            {t('admin.mysteryBox.listTitle')} ({cfg.rows.length})
          </span>
          <button
            type="button"
            data-testid="admin-mystery-box-add-btn"
            onClick={handleAddBox}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('admin.mysteryBox.addBox')}</span>
          </button>
        </div>

        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 tactical-scroll min-w-0">
          {cfg.rows.map((row, idx) => (
            <div
              key={row.id}
              data-testid={`admin-mystery-box-row-${row.id}`}
              className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="font-semibold text-slate-100 break-words min-w-0">
                  {getMysteryBoxName(row, cfg, lang)}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) =>
                      updateRow(idx, (r) => {
                        r.enabled = e.target.checked;
                      })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>{t('admin.mysteryBox.enabled')}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end min-w-0">
                <label className="space-y-1 min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    {t('admin.mysteryBox.grade')}
                  </span>
                  <select
                    value={row.grade}
                    onChange={(e) =>
                      updateRow(idx, (r) => {
                        r.grade = e.target.value as MysteryBoxGradeId;
                      })
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                  >
                    {MYSTERY_BOX_GRADE_IDS.map((gId) => (
                      <option key={gId} value={gId}>
                        {MYSTERY_BOX_GRADE_LABELS[gId][lang]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    {t('admin.mysteryBox.content')}
                  </span>
                  <select
                    value={row.content}
                    onChange={(e) =>
                      updateRow(idx, (r) => {
                        r.content = e.target.value as MysteryBoxContentId;
                      })
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                  >
                    {MYSTERY_BOX_CONTENT_IDS.map((cId) => (
                      <option key={cId} value={cId}>
                        {MYSTERY_BOX_CONTENT_LABELS[cId][lang]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 min-h-[36px] cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={row.wpShop.sell}
                    onChange={(e) =>
                      updateRow(idx, (r) => {
                        r.wpShop.sell = e.target.checked;
                      })
                    }
                    className="w-4 h-4 accent-amber-500 shrink-0"
                  />
                  <span className="text-[11px] truncate">
                    {t('admin.mysteryBox.sellInShop')}
                  </span>
                </label>

                <label className="space-y-1 min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    {t('admin.mysteryBox.price')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={row.wpShop.priceWp}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateRow(idx, (r) => {
                        r.wpShop.priceWp = val;
                      });
                    }}
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                  />
                </label>

                <label className="space-y-1 min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    {t('admin.mysteryBox.rate')} (%)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={row.wpShop.ratePct}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateRow(idx, (r) => {
                        r.wpShop.ratePct = val;
                      });
                    }}
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                  />
                </label>

                <label className="space-y-1 min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    {t('admin.mysteryBox.stock')} (min/max)
                  </span>
                  <div className="flex gap-1 min-w-0">
                    <input
                      type="number"
                      min={0}
                      value={row.wpShop.stockMin}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateRow(idx, (r) => {
                          r.wpShop.stockMin = val;
                        });
                      }}
                      className="w-1/2 min-w-0 h-9 px-1.5 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.wpShop.stockMax}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateRow(idx, (r) => {
                          r.wpShop.stockMax = val;
                        });
                      }}
                      className="w-1/2 min-w-0 h-9 px-1.5 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
                    />
                  </div>
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Give Block */}
      <div className="p-2.5 rounded border border-amber-500/35 bg-amber-950/15 space-y-2 min-w-0">
        <div className="text-xs font-bold text-amber-300">
          {t('admin.mysteryBox.giveTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end min-w-0">
          <label className="sm:col-span-6 space-y-1 min-w-0">
            <span className="text-[10px] text-slate-400 block">
              {t('admin.mysteryBox.name')}
            </span>
            <select
              data-testid="admin-mystery-give-select"
              value={
                giveOptions.some((o) => o.id === giveItemId)
                  ? giveItemId
                  : giveOptions[0]?.id ?? ''
              }
              onChange={(e) => setGiveItemId(e.target.value)}
              className="w-full h-10 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            >
              {giveOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 space-y-1 min-w-0">
            <span className="text-[10px] text-slate-400 block">Qty</span>
            <input
              type="number"
              min={1}
              max={9999}
              data-testid="admin-mystery-give-qty"
              value={giveQty}
              onChange={(e) => setGiveQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-full h-10 px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs"
            />
          </label>
          <div className="sm:col-span-4">
            <button
              type="button"
              data-testid="admin-mystery-give-btn"
              onClick={handleGive}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>{t('admin.mysteryBox.giveBtn')}</span>
            </button>
          </div>
        </div>
        {giveResult && (
          <div
            data-testid="admin-mystery-give-result"
            className="text-xs text-emerald-300 font-medium break-words"
          >
            {giveResult}
          </div>
        )}
      </div>
    </div>
  );
}
