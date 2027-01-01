import { BtnIcon } from '../BtnIcon';
import { parseBuffCardId } from '../../data/buffCards';
import { ITEM_TEMPLATES } from '../../data/items';
import type { MysteryBoxRollItemKind } from '../../engine/mysteryBoxes';
import { getCardName } from '../../engine/starterEvent';
import { getBuffCardName, getSectorName, useI18n } from '../../i18n';
import { BottomSheet } from '../BottomSheet';
import { getSupplyName } from '../SupplyLoadoutBar';

export interface MysteryBoxOpenDialogItem {
  itemKind: MysteryBoxRollItemKind;
  itemId: string;
  family: string;
  tier: number;
  qty: number;
  rolledQty: number;
  lostQty: number;
  jackpotHits: number;
  nanoBaseId?: string;
  nanoSold?: number;
  nanoSoldCr?: number;
}

export interface MysteryBoxOpenDialogState {
  boxName: string;
  opened: number;
  jackpotCount: number;
  soldForCredit: number;
  items: MysteryBoxOpenDialogItem[];
}

export interface MysteryBoxOpenDialogProps {
  result: MysteryBoxOpenDialogState | null;
  onClose: () => void;
}

export function MysteryBoxOpenDialog({
  result,
  onClose,
}: MysteryBoxOpenDialogProps) {
  const { lang, t } = useI18n();
  const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';

  const resolveItemName = (item: MysteryBoxOpenDialogItem): string => {
    if (item.itemKind === 'supply') {
      return getSupplyName(item.itemId, t);
    }
    if (item.itemKind === 'module') {
      const tpl = ITEM_TEMPLATES.find((it) => it.id === item.itemId);
      if (tpl) return lang === 'en' ? tpl.nameEn : tpl.nameVi;
      return item.itemId;
    }
    if (item.itemKind === 'buff_card') {
      const parsed = parseBuffCardId(item.itemId);
      if (parsed) return getBuffCardName(lang, parsed.kind, parsed.tier);
      return item.itemId;
    }
    return getCardName(item.itemId, lang);
  };

  const totalLost = result
    ? result.items.reduce((sum, it) => sum + (it.lostQty ?? 0), 0)
    : 0;

  return (
    <BottomSheet
      open={result !== null}
      onClose={onClose}
      title={
        result
          ? t('gear.box.resultTitle', {
              n: result.opened,
              name: result.boxName,
            })
          : ''
      }
      footer={
        <div className="flex justify-end">
          <button data-tone="quiet"
            type="button"
            data-testid="mystery-box-result-close"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[38px] px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('common.close')}
          </button>
        </div>
      }
    >
      {result && (
        <div
          data-testid="mystery-box-result-dialog"
          className="space-y-2.5 text-xs text-slate-200 min-w-0"
        >
          {result.jackpotCount > 0 && (
            <div
              data-testid="mystery-box-result-jackpot"
              className="p-2 rounded border border-amber-400/50 bg-amber-500/15 text-amber-200 font-bold"
            >
              {t('gear.box.jackpotLine', { k: result.jackpotCount })}
            </div>
          )}

          {result.items.length === 0 ? (
            <p className="text-slate-400">{t('gear.box.emptyLoot')}</p>
          ) : (
            <ul className="space-y-1.5 min-w-0">
              {result.items.map((item) => (
                <li
                  key={`${item.itemKind}:${item.itemId}`}
                  data-testid={`mystery-box-result-item-${item.itemId}`}
                  className="p-2 rounded border border-slate-800 bg-slate-950/75 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 text-[10px] font-bold text-cyan-200 shrink-0">
                      T{item.tier}
                    </span>
                    <span className="font-medium text-slate-100 break-words min-w-0">
                      {resolveItemName(item)}
                    </span>
                  </div>
                  <span className="font-mono-nums font-bold text-amber-300 shrink-0">
                    ×{item.qty > 0 ? item.qty : item.rolledQty}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {(result.soldForCredit > 0 || totalLost > 0) &&
            !result.items.some((it) => it.itemKind === 'nano') && (
              <div
                data-testid="mystery-box-result-overflow"
                className="p-2 rounded border border-sky-500/40 bg-sky-500/10 text-sky-200 text-[11px] break-words"
              >
                {t('gear.box.overflowLine', {
                  n: totalLost,
                  cr: result.soldForCredit.toLocaleString(numberLocale),
                })}
              </div>
            )}

          {result.items
            .filter((it) => it.itemKind === 'nano')
            .map((it) => {
              const baseLabel = it.nanoBaseId
                ? getSectorName(lang, it.nanoBaseId) || it.nanoBaseId
                : '—';
              return (
                <div
                  key={`nano-summary-${it.itemId}`}
                  data-testid="mystery-box-result-nano-line"
                  className="p-2 rounded border border-cyan-500/40 bg-cyan-500/10 text-cyan-100 text-[11px] space-y-1 break-words"
                >
                  <div>
                    {t('mysteryBox.nano.received', {
                      amount: it.qty.toLocaleString(numberLocale),
                      base: baseLabel,
                    })}
                  </div>
                  {(it.nanoSold ?? 0) > 0 && (
                    <div
                      data-testid="mystery-box-result-nano-overflow"
                      className="text-amber-200"
                    >
                      {t('mysteryBox.nano.overflowSold', {
                        amount: (it.nanoSold ?? 0).toLocaleString(numberLocale),
                        base: baseLabel,
                        cr: (it.nanoSoldCr ?? 0).toLocaleString(numberLocale),
                      })}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </BottomSheet>
  );
}
