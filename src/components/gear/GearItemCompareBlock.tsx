import { RARITY_META } from '../../data/items';
import { calculateItemPowerScore } from '../../engine/inventory';
import { computeItemPrice, countNonZeroTraits } from '../../engine/itemPrice';
import { getItemInstanceName, getSlotLabel, useI18n } from '../../i18n';
import type { ItemInstance } from '../../types/game';
import type { StatCompareRow } from '../../utils/gearCompare';

interface GearItemCompareBlockProps {
  equippedItem: ItemInstance | null;
  viewedItem: ItemInstance;
  rows: StatCompareRow[];
}

/**
 * Equipped-vs-viewed comparison cards + 4-column stat delta table.
 * Rendered inside the docked GEAR item detail dialog.
 */
export function GearItemCompareBlock({
  equippedItem,
  viewedItem,
  rows,
}: GearItemCompareBlockProps) {
  const { lang, t } = useI18n();

  return (
    <section
      data-testid="gear-compare-section"
      className="pt-3 mt-3 border-t border-slate-800/90 space-y-2.5 min-w-0"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h3 className="font-display text-base font-bold tracking-wide text-slate-100">
          {t('gear.statsHeading')}
        </h3>
        <span className="text-xs font-medium text-slate-400 shrink-0">
          {getSlotLabel(lang, viewedItem.slot)}
        </span>
      </div>

      {/* Two Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
        <div
          data-testid="gear-compare-card-equipped"
          className="rounded border border-slate-800/80 bg-[#080C14] p-2.5 space-y-1 min-w-0"
        >
          {equippedItem ? (
            <>
              <div
                className={`text-xs font-bold break-words ${
                  RARITY_META[equippedItem.rarity].textClass
                }`}
              >
                {t('gear.compare.equippedHeader', {
                  name: getItemInstanceName(lang, equippedItem, true),
                })}
              </div>
              <div className="text-[11px] font-mono-nums text-slate-300 flex flex-wrap gap-x-2 gap-y-0.5">
                <span>
                  {t('common.tier', { tier: equippedItem.tier })} ·{' '}
                  {t('common.levelShort')}
                  {equippedItem.requiredLevel}
                  {equippedItem.enchantLevel > 0
                    ? ` · +${equippedItem.enchantLevel}`
                    : ''}
                </span>
                <span>
                  {t('common.quality', { pct: equippedItem.rollQuality })}
                </span>
              </div>
              <div className="text-[11px] font-mono-nums text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5">
                <span>
                  {t('common.power')}: {calculateItemPowerScore(equippedItem)}
                </span>
                <span>
                  {t('gear.compare.refShopPrice', {
                    price: computeItemPrice({
                      slot: equippedItem.slot,
                      tier: equippedItem.tier,
                      rarity: equippedItem.rarity,
                      rollQuality: equippedItem.rollQuality,
                      affixCount: equippedItem.affixes.length,
                      traitCount: countNonZeroTraits(equippedItem.specialTraits),
                    }).toLocaleString(),
                  })}
                </span>
              </div>
            </>
          ) : (
            <div className="text-xs font-semibold text-slate-400">
              {t('gear.compare.equippedEmpty')}
            </div>
          )}
        </div>

        <div
          data-testid="gear-compare-card-viewed"
          className="rounded border border-sky-500/40 bg-[#080C14] p-2.5 space-y-1 min-w-0"
        >
          <div
            className={`text-xs font-bold break-words ${
              RARITY_META[viewedItem.rarity].textClass
            }`}
          >
            {t('gear.compare.viewedHeader', {
              name: getItemInstanceName(lang, viewedItem, true),
            })}
          </div>
          <div className="text-[11px] font-mono-nums text-slate-300 flex flex-wrap gap-x-2 gap-y-0.5">
            <span>
              {t('common.tier', { tier: viewedItem.tier })} ·{' '}
              {t('common.levelShort')}
              {viewedItem.requiredLevel}
              {viewedItem.enchantLevel > 0
                ? ` · +${viewedItem.enchantLevel}`
                : ''}
            </span>
            <span>{t('common.quality', { pct: viewedItem.rollQuality })}</span>
          </div>
          <div className="text-[11px] font-mono-nums text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5">
            <span>
              {t('common.power')}: {calculateItemPowerScore(viewedItem)}
            </span>
            <span>
              {t('gear.compare.refShopPrice', {
                price: computeItemPrice({
                  slot: viewedItem.slot,
                  tier: viewedItem.tier,
                  rarity: viewedItem.rarity,
                  rollQuality: viewedItem.rollQuality,
                  affixCount: viewedItem.affixes.length,
                  traitCount: countNonZeroTraits(viewedItem.specialTraits),
                }).toLocaleString(),
              })}
            </span>
          </div>
        </div>
      </div>

      {/* 4-column Stat Compare Table */}
      <table
        data-testid="gear-compare-table"
        className="w-full table-fixed border-collapse text-[11px] sm:text-xs"
      >
        <colgroup>
          <col className="w-[30%]" />
          <col className="w-[18%]" />
          <col className="w-[18%]" />
          <col className="w-[34%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
            <th className="py-1.5 pr-1 text-left font-medium">
              {t('gear.compare.colStat')}
            </th>
            <th className="py-1.5 px-1 text-right font-medium">
              {t('gear.compare.colEquipped')}
            </th>
            <th className="py-1.5 px-1 text-right font-medium">
              {t('gear.compare.colViewed')}
            </th>
            <th className="py-1.5 pl-1 text-right font-medium">
              {t('gear.compare.colDiff')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {rows.map((row) => (
            <tr key={row.key} data-testid={`gear-compare-row-${row.key}`}>
              <td className="py-1.5 pr-1 text-left font-medium text-slate-200 break-words">
                {row.name}
              </td>
              <td className="py-1.5 px-1 text-right font-mono-nums">
                {row.a === null ? (
                  <span className="text-slate-500">—</span>
                ) : row.kind === 'lost' ? (
                  <span className="line-through text-slate-400">{row.a}</span>
                ) : (
                  <span className="text-slate-200">{row.a}</span>
                )}
              </td>
              <td className="py-1.5 px-1 text-right font-mono-nums">
                {row.b === null ? (
                  <span className="text-slate-500">—</span>
                ) : (
                  <span className="text-slate-100 font-semibold">{row.b}</span>
                )}
              </td>
              <td
                data-testid={`gear-compare-diff-${row.key}`}
                className="py-1.5 pl-1 text-right font-mono-nums break-words"
              >
                {row.kind === 'better' ? (
                  <span className="text-emerald-400 font-semibold">
                    {t('gear.compare.better', { delta: row.delta })}
                  </span>
                ) : row.kind === 'worse' ? (
                  <span className="text-red-400 font-semibold">
                    {t('gear.compare.worse', {
                      delta: Math.abs(row.delta),
                    })}
                  </span>
                ) : row.kind === 'lost' ? (
                  <span className="text-sky-400 font-medium">
                    {t('gear.compare.lost')}
                  </span>
                ) : row.kind === 'new' ? (
                  <span className="text-amber-300 font-medium">
                    {t('gear.compare.new')}
                  </span>
                ) : (
                  <span>{t('gear.compare.same')}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
