import { CreditCard, RefreshCw, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getSupplyTemplateById,
  SUPPLY_TEMPLATE_FAMILIES,
} from '../data/consumables';
import { getCatalogRow } from '../data/iconCatalog';
import { SHOP_CONFIG } from '../data/items';
import { getVoucherById, getVoucherPriceWp } from '../data/vouchers';
import { computeSupplyPrice } from '../engine/itemPrice';
import {
  getCrateCreditPrice,
  getSupplyWpPrice,
  sanitizeCrateShopConfig,
  sanitizeSupplyShopMaxRefreshes,
  sanitizeSupplyShopRefresh,
  sanitizeSupplyShopRefreshBaseCost,
} from '../engine/shop';
import { getCardName, type CardKind } from '../engine/starterEvent';
import { getSupplyStackCap, getSupplyStockCount } from '../engine/supplies';
import {
  getValueCardPrice,
  resolveValueCardInfoById,
  resolveValueCardShopConfig,
} from '../engine/valueCardShop';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type {
  CrateShopListing,
  SupplyFamily,
  SupplyShopListing,
  SupplyShopWpListing,
  SupplyTemplate,
  ValueCardShopListing,
  VoucherDef,
  VoucherShopListing,
} from '../types/game';
import { CatalogIcon } from './CatalogIcon';
import { ConsumableIcon } from './GameIcons';
import { formatSupplyEffectSummary, getSupplyName } from './SupplyLoadoutBar';
import {
  SupplyTradeConfirm,
  type SupplyTradeConfirmCrate,
  type SupplyTradeConfirmValueCard,
  type SupplyTradeConfirmVoucher,
} from './SupplyTradeConfirm';

export interface SupplyShopPanelProps {
  onNotice?: (message: string) => void;
}

const BUY_QUANTITIES = [1, 5, 10] as const;
const VOUCHER_BUY_QUANTITIES = [1, 5] as const;
const SELL_QUANTITIES = [1, 5] as const;

interface ResolvedListingRow {
  rowKey: string;
  remaining: number;
  tpl: SupplyTemplate;
  owned: number;
  unitPrice: number;
  currency: 'CR' | 'WP';
  wpSlotId?: string;
}

interface OwnedSupplyRow {
  tpl: SupplyTemplate;
  owned: number;
  unitSellPrice: number;
}

interface VoucherListingRow {
  def: VoucherDef;
  name: string;
  desc: string;
  remaining: number;
  owned: number;
  unitPrice: number;
}

interface ValueCardListingRow {
  cardId: string;
  kind: CardKind;
  tier: number;
  name: string;
  desc: string;
  remaining: number;
  owned: number;
  unitPrice: number;
}

export function SupplyShopPanel({ onNotice }: SupplyShopPanelProps) {
  const { lang, t } = useI18n();
  const credits = useGameStore((s) => s.pilot.credits);
  const warPoints = useGameStore((s) => s.pilot.warPoints ?? 0);
  const activeGearId = useGameStore((s) => s.pilot.activeGearId);
  const gears = useGameStore((s) => s.pilot.gears);
  const consumables = useGameStore((s) => s.pilot.consumables);
  const ownedVouchers = useGameStore((s) => s.pilot.vouchers);
  const ownedCards = useGameStore((s) => s.pilot.cards);
  const supplyShopStock = useGameStore((s) => s.supplyShopStock);
  const supplyShopStockWp = useGameStore((s) => s.supplyShopStockWp);
  const voucherShopStockWp = useGameStore((s) => s.voucherShopStockWp);
  const valueCardStockCredit = useGameStore((s) => s.valueCardStockCredit);
  const valueCardStockWp = useGameStore((s) => s.valueCardStockWp);
  const crateShopStockWp = useGameStore((s) => s.crateShopStockWp);
  const crateShopStockCredit = useGameStore((s) => s.crateShopStockCredit);
  const supplyShopRefresh = useGameStore((s) => s.supplyShopRefresh);
  const battlesUntilRestock = useGameStore((s) => s.battlesUntilRestock);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const supplyStackCap = getSupplyStackCap(adminConfig);
  const iconCatalogMods = useGameStore((s) => s.adminConfig.iconCatalogMods);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const autoRepeatActive = useGameStore((s) =>
    Boolean(s.autoRepeatSession?.active)
  );
  const buySupply = useGameStore((s) => s.buySupply);
  const buySupplyWp = useGameStore((s) => s.buySupplyWp);
  const buyVoucher = useGameStore((s) => s.buyVoucher);
  const buyValueCard = useGameStore((s) => s.buyValueCard);
  const buyCrateWp = useGameStore((s) => s.buyCrateWp);
  const buyCrateCredit = useGameStore((s) => s.buyCrateCredit);
  const refreshSupplyShop = useGameStore((s) => s.refreshSupplyShop);
  const sellSupply = useGameStore((s) => s.sellSupply);

  const isLocked = isBattleActive({ screen, battle }) || autoRepeatActive;
  const [supplyArea, setSupplyArea] = useState<'CR' | 'WP'>('CR');
  const [crateQtyBySlot, setCrateQtyBySlot] = useState<Record<string, number>>(
    {}
  );
  const [pendingTrade, setPendingTrade] = useState<{
    mode: 'buy' | 'sell';
    currency: 'CR' | 'WP';
    template?: SupplyTemplate;
    voucher?: SupplyTradeConfirmVoucher;
    crate?: SupplyTradeConfirmCrate;
    valueCard?: SupplyTradeConfirmValueCard;
    qty: number;
    unitPrice: number;
    wpSlotId?: string;
  } | null>(null);

  const groupedFamilies = useMemo(() => {
    const byFamily = new Map<SupplyFamily, ResolvedListingRow[]>();
    for (const family of SUPPLY_TEMPLATE_FAMILIES) {
      byFamily.set(family, []);
    }
    for (const listing of supplyShopStock as SupplyShopListing[]) {
      const tpl = getSupplyTemplateById(listing.templateId);
      if (!tpl) continue;
      const bucket = byFamily.get(tpl.family);
      if (!bucket) continue;
      bucket.push({
        rowKey: tpl.id,
        remaining: listing.remaining,
        tpl,
        owned: getSupplyStockCount(consumables, tpl.id),
        unitPrice: computeSupplyPrice(tpl, adminConfig),
        currency: 'CR',
      });
    }
    const result: Array<{ family: SupplyFamily; rows: ResolvedListingRow[] }> =
      [];
    for (const family of SUPPLY_TEMPLATE_FAMILIES) {
      const rows = byFamily.get(family) ?? [];
      if (rows.length === 0) continue;
      rows.sort(
        (a, b) => a.tpl.tier - b.tpl.tier || a.tpl.id.localeCompare(b.tpl.id)
      );
      result.push({ family, rows });
    }
    return result;
  }, [supplyShopStock, consumables, adminConfig]);

  const wpRows = useMemo<ResolvedListingRow[]>(() => {
    const rows: ResolvedListingRow[] = [];
    for (const listing of supplyShopStockWp as SupplyShopWpListing[]) {
      const tpl = getSupplyTemplateById(listing.templateId);
      if (!tpl) continue;
      rows.push({
        rowKey: listing.slotId,
        remaining: listing.remaining,
        tpl,
        owned: getSupplyStockCount(consumables, tpl.id),
        unitPrice: getSupplyWpPrice(tpl, adminConfig),
        currency: 'WP',
        wpSlotId: listing.slotId,
      });
    }
    return rows;
  }, [supplyShopStockWp, consumables, adminConfig]);

  const voucherRows = useMemo<VoucherListingRow[]>(() => {
    const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
    const rows: VoucherListingRow[] = [];
    for (const listing of (voucherShopStockWp ?? []) as VoucherShopListing[]) {
      const def = getVoucherById(listing.voucherId, adminConfig);
      if (!def) continue;
      const valueFormatted = def.value.toLocaleString(numberLocale);
      const name =
        def.kind === 'credit'
          ? t('shop.voucherNameCredit', { value: valueFormatted })
          : t('shop.voucherNameExp', { value: valueFormatted });
      const desc =
        def.kind === 'credit'
          ? t('shop.voucherCreditDesc')
          : t('shop.voucherExpDesc');
      rows.push({
        def,
        name,
        desc,
        remaining: Math.max(0, Math.floor(listing.remaining)),
        owned: Math.max(0, Math.floor(ownedVouchers?.[def.id] ?? 0)),
        unitPrice: getVoucherPriceWp(def, adminConfig),
      });
    }
    return rows;
  }, [voucherShopStockWp, ownedVouchers, adminConfig, lang, t]);

  const valueCardCfg = useMemo(
    () => resolveValueCardShopConfig(adminConfig),
    [adminConfig]
  );

  const buildValueCardRows = (
    shop: 'credit' | 'wp',
    stock: readonly ValueCardShopListing[] | undefined
  ): ValueCardListingRow[] => {
    if (!valueCardCfg.enabled) return [];
    const sellsExp =
      shop === 'credit'
        ? valueCardCfg.creditShop.sellsExp
        : valueCardCfg.wpShop.sellsExp;
    const sellsCredit =
      shop === 'credit'
        ? valueCardCfg.creditShop.sellsCredit
        : valueCardCfg.wpShop.sellsCredit;
    const rows: ValueCardListingRow[] = [];
    for (const listing of stock ?? []) {
      const info = resolveValueCardInfoById(listing.cardId, adminConfig);
      if (!info) continue;
      if (info.kind === 'exp' && !sellsExp) continue;
      if (info.kind === 'credit' && !sellsCredit) continue;
      const unitPrice = getValueCardPrice(
        shop,
        info.kind,
        info.tier,
        valueCardCfg,
        adminConfig
      );
      if (unitPrice === null) continue;
      rows.push({
        cardId: info.cardId,
        kind: info.kind,
        tier: info.tier,
        name: getCardName(info.cardId, lang),
        desc:
          info.kind === 'credit'
            ? t('shop.valueCardCreditDesc')
            : t('shop.valueCardExpDesc'),
        remaining: Math.max(0, Math.floor(listing.remaining)),
        owned: Math.max(0, Math.floor(ownedCards?.[info.cardId] ?? 0)),
        unitPrice,
      });
    }
    return rows;
  };

  const valueCardCreditRows = useMemo<ValueCardListingRow[]>(
    () => buildValueCardRows('credit', valueCardStockCredit),
    [valueCardStockCredit, ownedCards, valueCardCfg, adminConfig, lang, t]
  );

  const valueCardWpRows = useMemo<ValueCardListingRow[]>(
    () => buildValueCardRows('wp', valueCardStockWp),
    [valueCardStockWp, ownedCards, valueCardCfg, adminConfig, lang, t]
  );

  const crateCfg = useMemo(
    () => sanitizeCrateShopConfig(adminConfig?.crateShop),
    [adminConfig]
  );

  const crateOwned = useMemo(
    () =>
      (consumables ?? []).reduce(
        (sum, c) =>
          c.kind === 'supply_crate'
            ? sum + Math.max(0, Math.floor(c.quantity))
            : sum,
        0
      ),
    [consumables]
  );

  const crateCreditRows = useMemo<CrateShopListing[]>(
    () => (crateShopStockCredit ?? []) as CrateShopListing[],
    [crateShopStockCredit]
  );

  const crateWpRows = useMemo<CrateShopListing[]>(
    () => (crateShopStockWp ?? []) as CrateShopListing[],
    [crateShopStockWp]
  );

  const creditCount = useMemo(
    () =>
      crateCreditRows.length +
      groupedFamilies.reduce((sum, g) => sum + g.rows.length, 0),
    [crateCreditRows.length, groupedFamilies]
  );

  const ownedRows = useMemo<OwnedSupplyRow[]>(() => {
    const seen = new Set<string>();
    const rows: OwnedSupplyRow[] = [];
    for (const item of consumables ?? []) {
      if (item.kind !== 'battle_supply' || item.quantity <= 0) continue;
      const tplId = item.templateId ?? item.id;
      if (seen.has(tplId)) continue;
      const tpl = getSupplyTemplateById(tplId);
      if (!tpl) continue;
      seen.add(tplId);
      const owned = getSupplyStockCount(consumables, tpl.id);
      if (owned <= 0) continue;
      rows.push({
        tpl,
        owned,
        unitSellPrice: Math.round(
          computeSupplyPrice(tpl, adminConfig) * SHOP_CONFIG.sellPriceRatio
        ),
      });
    }
    const familyOrder = new Map<SupplyFamily, number>(
      SUPPLY_TEMPLATE_FAMILIES.map((f, idx) => [f, idx])
    );
    rows.sort(
      (a, b) =>
        (familyOrder.get(a.tpl.family) ?? 99) -
          (familyOrder.get(b.tpl.family) ?? 99) ||
        a.tpl.tier - b.tpl.tier ||
        a.tpl.id.localeCompare(b.tpl.id)
    );
    return rows;
  }, [consumables, adminConfig]);

  const getBuyDisabledReason = (
    row: ResolvedListingRow,
    qty: number
  ): string | null => {
    if (row.remaining <= 0) return t('shop.supplySoldOut');
    if (isLocked) return t('supply.lockedHint');
    if (row.owned + qty > supplyStackCap) {
      return t('shop.supplyOverCap', { cap: supplyStackCap });
    }
    if (qty > row.remaining) {
      return t('shop.supplyOverRemaining', { count: row.remaining });
    }
    const balance = row.currency === 'WP' ? warPoints : credits;
    if (row.unitPrice * qty > balance) {
      return row.currency === 'WP'
        ? t('shop.supplyShortWp')
        : t('shop.supplyShortCredits');
    }
    return null;
  };

  const getMaxBuyQty = (row: ResolvedListingRow): number => {
    const balance = row.currency === 'WP' ? warPoints : credits;
    const capRoom = Math.max(0, supplyStackCap - row.owned);
    const affordable =
      row.unitPrice > 0
        ? Math.floor(Math.max(0, balance) / row.unitPrice)
        : row.remaining;
    return Math.max(0, Math.min(row.remaining, affordable, capRoom));
  };

  const getMaxDisabledReason = (
    row: ResolvedListingRow,
    maxQty: number
  ): string | null => {
    if (isLocked) return t('supply.lockedHint');
    if (maxQty > 0) return null;
    if (row.remaining <= 0) return t('shop.supplySoldOut');
    if (supplyStackCap - row.owned <= 0) {
      return t('shop.supplyOverCap', { cap: supplyStackCap });
    }
    return row.currency === 'WP'
      ? t('shop.supplyShortWp')
      : t('shop.supplyShortCredits');
  };

  const formatRowReasonSummary = (row: ResolvedListingRow): string | null => {
    if (row.remaining <= 0) {
      return t('shop.supplySoldOut');
    }
    if (isLocked) return t('supply.lockedHint');
    if (supplyStackCap - row.owned <= 0) {
      return t('shop.supplyOverCap', { cap: supplyStackCap });
    }
    const balance = row.currency === 'WP' ? warPoints : credits;
    if (balance < row.unitPrice) {
      return row.currency === 'WP'
        ? t('shop.supplyShortWp')
        : t('shop.supplyShortCredits');
    }
    for (const qty of BUY_QUANTITIES) {
      const btnReason = getBuyDisabledReason(row, qty);
      if (btnReason) return btnReason;
    }
    return null;
  };

  const refreshUsed = sanitizeSupplyShopRefresh(supplyShopRefresh).used;
  const maxRefreshes = sanitizeSupplyShopMaxRefreshes(
    adminConfig?.supplyShopMaxRefreshes
  );
  const refreshBaseCost = sanitizeSupplyShopRefreshBaseCost(
    adminConfig?.supplyShopRefreshBaseCost
  );
  const refreshAtLimit = refreshUsed >= maxRefreshes;
  const refreshStepDisplay = refreshAtLimit ? maxRefreshes : refreshUsed + 1;
  const refreshCost = refreshUsed * refreshBaseCost;
  const refreshCostLabel = `${refreshCost.toLocaleString('en-US')} CR`;
  const refreshBattlesLeft = Math.max(0, battlesUntilRestock);
  const refreshDisabledReason = isLocked
    ? t('supply.lockedHint')
    : refreshAtLimit
      ? t('shop.supplyRefreshLimitHint', { count: refreshBattlesLeft })
      : credits < refreshCost
        ? t('shop.supplyShortCredits')
        : null;

  const handleRefreshSupply = () => {
    const res = refreshSupplyShop();
    if (!res.ok) {
      if (res.reason === 'locked') {
        onNotice?.(t('supply.lockedHint'));
      } else if (res.reason === 'limit') {
        onNotice?.(
          t('shop.supplyRefreshLimitHint', {
            count: res.battlesLeft ?? refreshBattlesLeft,
          })
        );
      } else if (res.reason === 'credits') {
        onNotice?.(t('shop.supplyShortCredits'));
      }
      return;
    }
    onNotice?.(
      t('shop.supplyRefreshSuccess', {
        cost: `${(res.cost ?? 0).toLocaleString('en-US')} CR`,
      })
    );
  };

  const handleBuy = (
    tpl: SupplyTemplate,
    qty: number,
    unitPrice: number,
    currency: 'CR' | 'WP',
    wpSlotId?: string
  ) => {
    if (currency === 'WP' && wpSlotId) {
      const res = buySupplyWp(wpSlotId, qty);
      if (res.ok && res.bought > 0) {
        onNotice?.(
          t('shop.supplyBuyWpNotice', {
            qty: res.bought,
            name: getSupplyName(tpl.id, t),
            cost: (res.bought * unitPrice).toLocaleString(),
          })
        );
      } else {
        onNotice?.(t('shop.supplyBuyFailed'));
      }
      return;
    }

    const res = buySupply(tpl.id, qty);
    if (res.ok && res.bought > 0) {
      onNotice?.(
        t('shop.supplyBuyNotice', {
          qty: res.bought,
          name: getSupplyName(tpl.id, t),
          cost: (res.bought * unitPrice).toLocaleString(),
        })
      );
    } else {
      onNotice?.(t('shop.supplyBuyFailed'));
    }
  };

  const handleSell = (tpl: SupplyTemplate, qty: number) => {
    const res = sellSupply(tpl.id, qty);
    if (res.ok && res.sold > 0) {
      onNotice?.(
        t('shop.supplySellNotice', {
          qty: res.sold,
          name: getSupplyName(tpl.id, t),
          credits: res.creditsEarned.toLocaleString(),
        })
      );
    } else {
      onNotice?.(t('shop.supplySellFailed'));
    }
  };

  const handleBuyVoucher = (
    voucher: SupplyTradeConfirmVoucher,
    qty: number,
    unitPrice: number
  ) => {
    const res = buyVoucher(voucher.def.id, qty);
    if (res.ok && res.bought > 0) {
      onNotice?.(
        t('shop.voucherBuyNotice', {
          qty: res.bought,
          name: voucher.name,
          cost: (res.bought * unitPrice).toLocaleString(),
        })
      );
    } else {
      onNotice?.(t('shop.voucherBuyFailed'));
    }
  };

  const handleBuyCrate = (
    crate: SupplyTradeConfirmCrate,
    qty: number,
    currency: 'CR' | 'WP'
  ) => {
    const res =
      currency === 'WP'
        ? buyCrateWp(crate.slotId, qty)
        : buyCrateCredit(crate.slotId, qty);
    if (res.ok && res.bought > 0) {
      if (res.cappedByStack) {
        onNotice?.(
          t('shop.crateBuyPartialCapNotice', {
            qty: res.bought,
            name: crate.name,
            cap: supplyStackCap,
            cost: res.cost.toLocaleString(),
            currency,
          })
        );
      } else {
        onNotice?.(
          t('shop.crateBuyNotice', {
            qty: res.bought,
            name: crate.name,
            cost: res.cost.toLocaleString(),
            currency,
          })
        );
      }
      return;
    }
    if (res.reason === 'full') {
      onNotice?.(t('shop.crateFullCap', { cap: supplyStackCap }));
    } else if (res.reason === 'no_funds') {
      onNotice?.(
        currency === 'WP'
          ? t('shop.supplyShortWp')
          : t('shop.supplyShortCredits')
      );
    } else {
      onNotice?.(t('shop.crateBuyFailed'));
    }
  };

  const handleBuyValueCard = (
    card: SupplyTradeConfirmValueCard,
    qty: number,
    unitPrice: number,
    currency: 'CR' | 'WP'
  ) => {
    const res = buyValueCard(card.cardId, qty, currency);
    if (res.ok && res.bought > 0) {
      onNotice?.(
        t('shop.valueCardBuyNotice', {
          qty: res.bought,
          name: card.name,
          cost: (res.bought * unitPrice).toLocaleString(),
          currency,
        })
      );
    } else {
      onNotice?.(t('shop.valueCardBuyFailed'));
    }
  };

  const handleConfirmTrade = () => {
    if (!pendingTrade) return;
    const trade = pendingTrade;
    setPendingTrade(null);
    if (trade.valueCard) {
      handleBuyValueCard(
        trade.valueCard,
        trade.qty,
        trade.unitPrice,
        trade.currency
      );
      return;
    }
    if (trade.crate) {
      handleBuyCrate(trade.crate, trade.qty, trade.currency);
      return;
    }
    if (trade.voucher) {
      handleBuyVoucher(trade.voucher, trade.qty, trade.unitPrice);
      return;
    }
    if (!trade.template) return;
    if (trade.mode === 'buy') {
      handleBuy(
        trade.template,
        trade.qty,
        trade.unitPrice,
        trade.currency,
        trade.wpSlotId
      );
    } else {
      handleSell(trade.template, trade.qty);
    }
  };

  const getCrateQty = (slotId: string, remaining: number): number => {
    const maxAllowed = Math.max(1, remaining);
    const stored = crateQtyBySlot[slotId] ?? 1;
    return Math.max(1, Math.min(maxAllowed, stored));
  };

  const stepCrateQty = (slotId: string, delta: number, remaining: number) => {
    const maxAllowed = Math.max(1, remaining);
    setCrateQtyBySlot((prev) => {
      const current = prev[slotId] ?? 1;
      const next = Math.max(1, Math.min(maxAllowed, current + delta));
      return { ...prev, [slotId]: next };
    });
  };

  const renderCrateRow = (
    listing: CrateShopListing,
    currency: 'CR' | 'WP',
    testIdPrefix: string
  ) => {
    const isWp = currency === 'WP';
    const remaining = Math.max(0, Math.floor(listing.remaining));
    const isSoldOut = remaining <= 0;
    const unitPrice = isWp
      ? crateCfg.wp.price
      : getCrateCreditPrice({ activeGearId, gears }, adminConfig);
    const qty = getCrateQty(listing.slotId, remaining);
    const room = Math.max(0, supplyStackCap - crateOwned);
    const effectiveQty = room > 0 ? Math.min(qty, room) : qty;
    const balance = isWp ? warPoints : credits;
    const disabledReason = isSoldOut
      ? t('shop.supplySoldOut')
      : isLocked
        ? t('supply.lockedHint')
        : room <= 0
          ? t('shop.crateFullCap', { cap: supplyStackCap })
          : unitPrice * effectiveQty > balance
            ? isWp
              ? t('shop.supplyShortWp')
              : t('shop.supplyShortCredits')
            : null;
    const totalPrice = unitPrice * qty;
    const crateName = t('consumable.supply_crate.name');
    const crateDesc = t('shop.crateShopDesc');
    const btnToneClass = isWp
      ? 'border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200'
      : 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200';

    return (
      <div
        key={listing.slotId}
        data-testid={`${testIdPrefix}-row-${listing.slotId}`}
        data-sold-out={isSoldOut ? 'true' : 'false'}
        className={`py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 ${
          isSoldOut ? 'opacity-50' : ''
        }`}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="shrink-0 w-9 h-9 rounded border border-amber-500/40 bg-[#080B14] flex items-center justify-center">
            <ConsumableIcon kind="supply_crate" className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-sm md:text-xs font-semibold text-slate-100 truncate">
                {crateName}
              </span>
              <span className="text-[11px] text-slate-300 truncate">
                {crateDesc}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-nums">
              <span
                className={`font-semibold ${
                  isWp ? 'text-purple-300' : 'text-amber-300'
                }`}
              >
                {unitPrice.toLocaleString()} {currency}
              </span>
              <span
                data-testid={`${testIdPrefix}-remaining-${listing.slotId}`}
                className={isSoldOut ? 'text-rose-300' : 'text-sky-300'}
              >
                {t('shop.supplyRemaining', { count: remaining })}
              </span>
              <span
                data-testid={`${testIdPrefix}-owned-${listing.slotId}`}
                className="text-slate-400"
              >
                {t('shop.supplyOwned', { count: crateOwned })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-1 min-w-0 max-w-full shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div className="inline-flex items-center rounded border border-slate-700 bg-slate-900 overflow-hidden">
              <button
                type="button"
                data-testid={`${testIdPrefix}-dec-${listing.slotId}`}
                disabled={isSoldOut || isLocked || qty <= 1}
                onClick={() => stepCrateQty(listing.slotId, -1, remaining)}
                className="min-h-[38px] md:min-h-[32px] px-2 text-xs font-mono-nums text-slate-200 hover:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
                aria-label="-"
              >
                -
              </button>
              <span
                data-testid={`${testIdPrefix}-qty-${listing.slotId}`}
                className="px-2 text-xs font-mono-nums font-semibold text-slate-100"
              >
                {qty}
              </span>
              <button
                type="button"
                data-testid={`${testIdPrefix}-inc-${listing.slotId}`}
                disabled={isSoldOut || isLocked || qty >= remaining}
                onClick={() => stepCrateQty(listing.slotId, 1, remaining)}
                className="min-h-[38px] md:min-h-[32px] px-2 text-xs font-mono-nums text-slate-200 hover:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
                aria-label="+"
              >
                +
              </button>
            </div>
            <button
              type="button"
              data-testid={`${testIdPrefix}-buy-${listing.slotId}`}
              disabled={Boolean(disabledReason)}
              title={disabledReason ?? undefined}
              onClick={() =>
                setPendingTrade({
                  mode: 'buy',
                  currency,
                  crate: {
                    slotId: listing.slotId,
                    name: crateName,
                    desc: crateDesc,
                  },
                  qty,
                  unitPrice,
                })
              }
              className={`min-h-[38px] md:min-h-[32px] px-3 py-1 rounded border disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${btnToneClass}`}
            >
              <span>{t('shop.crateBuyBtn')}</span>
              <span className="text-[10px] font-normal opacity-85">
                {totalPrice.toLocaleString()} {currency}
              </span>
            </button>
          </div>
          {disabledReason && (
            <span
              data-testid={`${testIdPrefix}-reason-${listing.slotId}`}
              className={`text-[11px] ${
                isSoldOut ? 'text-rose-300' : 'text-slate-400'
              }`}
            >
              {disabledReason}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderBuyRow = (row: ResolvedListingRow, testIdPrefix: string) => {
    const { rowKey, remaining, tpl, owned, unitPrice, currency, wpSlotId } = row;
    const isWp = currency === 'WP';
    const isSoldOut = remaining <= 0;
    const iconRow = getCatalogRow(tpl.iconId, iconCatalogMods) ?? null;
    const effectText = formatSupplyEffectSummary(tpl, t);
    const reasonSummary = formatRowReasonSummary(row);
    const maxQty = getMaxBuyQty(row);
    const maxDisabledReason = getMaxDisabledReason(row, maxQty);
    const maxTotal = maxQty * unitPrice;

    const btnToneClass = isWp
      ? 'border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200'
      : 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200';

    return (
      <div
        key={rowKey}
        data-testid={
          testIdPrefix === 'supply'
            ? `supply-buy-row-${rowKey}`
            : `${testIdPrefix}-row-${rowKey}`
        }
        data-sold-out={isSoldOut ? 'true' : 'false'}
        className={`py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 ${
          isSoldOut ? 'opacity-50' : ''
        }`}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="shrink-0 w-9 h-9 rounded border border-slate-700/80 bg-[#080B14] flex items-center justify-center">
            <CatalogIcon
              row={iconRow}
              size="sm"
              showBadges={false}
              showArrowBadge={false}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-sm md:text-xs font-semibold text-slate-100 truncate">
                {getSupplyName(tpl.id, t)}
              </span>
              <span className="text-[10px] font-mono-nums px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                T{tpl.tier}
              </span>
              <span className="text-[11px] text-emerald-300 shrink-0">
                {effectText}
              </span>
              <span className="text-[11px] text-slate-400 shrink-0">
                · {t('supply.perBattleLimit', { n: tpl.perBattleLimit })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-nums">
              <span
                className={`font-semibold ${
                  isWp ? 'text-purple-300' : 'text-amber-300'
                }`}
              >
                {unitPrice.toLocaleString()} {currency}
              </span>
              <span
                data-testid={`${testIdPrefix}-remaining-${rowKey}`}
                className={isSoldOut ? 'text-rose-300' : 'text-sky-300'}
              >
                {t('shop.supplyRemaining', { count: remaining })}
              </span>
              <span
                data-testid={`${testIdPrefix}-owned-${rowKey}`}
                className="text-slate-400"
              >
                {t('shop.supplyOwned', { count: owned })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-1 min-w-0 max-w-full shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {BUY_QUANTITIES.map((qty) => {
              const reason = getBuyDisabledReason(row, qty);
              const totalPrice = unitPrice * qty;
              return (
                <button
                  key={qty}
                  type="button"
                  data-testid={`${testIdPrefix}-buy-${rowKey}-${qty}`}
                  disabled={Boolean(reason)}
                  title={reason ?? undefined}
                  onClick={() =>
                    setPendingTrade({
                      mode: 'buy',
                      currency,
                      template: tpl,
                      qty,
                      unitPrice,
                      wpSlotId,
                    })
                  }
                  className={`min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${btnToneClass}`}
                >
                  <span>x{qty}</span>
                  <span className="text-[10px] font-normal opacity-85">
                    {totalPrice.toLocaleString()} {currency}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              data-testid={`${testIdPrefix}-buy-${rowKey}-max`}
              disabled={Boolean(maxDisabledReason)}
              title={maxDisabledReason ?? undefined}
              onClick={() =>
                setPendingTrade({
                  mode: 'buy',
                  currency,
                  template: tpl,
                  qty: maxQty,
                  unitPrice,
                  wpSlotId,
                })
              }
              className={`min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${btnToneClass}`}
            >
              <span>{t('shop.supplyMaxBtn', { qty: maxQty })}</span>
              <span className="text-[10px] font-normal opacity-85">
                {maxTotal.toLocaleString()} {currency}
              </span>
            </button>
          </div>
          {reasonSummary && (
            <span
              data-testid={`${testIdPrefix}-reason-${rowKey}`}
              className={`text-[11px] ${
                isSoldOut ? 'text-rose-300' : 'text-slate-400'
              }`}
            >
              {reasonSummary}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderValueCardSection = (
    rows: ValueCardListingRow[],
    currency: 'CR' | 'WP',
    testIdPrefix: string
  ) => {
    const isWp = currency === 'WP';
    const balance = isWp ? warPoints : credits;
    const shortMsg = isWp
      ? t('shop.supplyShortWp')
      : t('shop.supplyShortCredits');
    const borderTone = isWp ? 'border-purple-500/35' : 'border-amber-500/35';
    const headingTone = isWp ? 'text-purple-300' : 'text-amber-300';
    const iconBoxTone = isWp
      ? 'border-purple-500/40 text-purple-300'
      : 'border-amber-500/40 text-amber-300';
    const badgeTone = isWp
      ? 'bg-purple-950/60 border-purple-500/30 text-purple-200'
      : 'bg-amber-950/60 border-amber-500/30 text-amber-200';
    const btnTone = isWp
      ? 'border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200'
      : 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200';

    return (
      <section
        data-testid={`${testIdPrefix}-section`}
        className={`rounded-lg border ${borderTone} bg-[#0D131D]/95 p-3 space-y-2 min-w-0`}
      >
        <h2
          className={`text-xs font-display font-bold uppercase tracking-wider ${headingTone}`}
        >
          {t('shop.valueCardSection', { count: rows.length })}
        </h2>

        {rows.length === 0 ? (
          <p
            data-testid={`${testIdPrefix}-empty`}
            className="text-sm text-slate-400 py-1 px-0.5"
          >
            {t('shop.valueCardEmpty')}
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {rows.map((row) => {
              const {
                cardId,
                kind,
                tier,
                name,
                desc,
                remaining,
                owned,
                unitPrice,
              } = row;
              const isSoldOut = remaining <= 0;
              const maxQty = Math.max(
                0,
                Math.min(
                  remaining,
                  unitPrice > 0
                    ? Math.floor(Math.max(0, balance) / unitPrice)
                    : remaining
                )
              );
              const maxDisabledReason = isLocked
                ? t('supply.lockedHint')
                : maxQty > 0
                  ? null
                  : isSoldOut
                    ? t('shop.supplySoldOut')
                    : shortMsg;
              const rowReason = isSoldOut
                ? t('shop.supplySoldOut')
                : isLocked
                  ? t('supply.lockedHint')
                  : balance < unitPrice
                    ? shortMsg
                    : null;

              return (
                <div
                  key={cardId}
                  data-testid={`${testIdPrefix}-row-${cardId}`}
                  data-sold-out={isSoldOut ? 'true' : 'false'}
                  className={`py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 ${
                    isSoldOut ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div
                      className={`shrink-0 w-9 h-9 rounded border bg-[#080B14] flex items-center justify-center ${iconBoxTone}`}
                    >
                      <CreditCard className="w-4 h-4" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-sm md:text-xs font-semibold text-slate-100 truncate">
                          {name}
                        </span>
                        <span
                          className={`text-[10px] font-mono-nums px-1.5 py-0.5 rounded border shrink-0 ${badgeTone}`}
                        >
                          T{tier} ·{' '}
                          {kind === 'credit'
                            ? t('shop.valueCardKindCredit')
                            : t('shop.valueCardKindExp')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-nums">
                        <span className={`font-semibold ${headingTone}`}>
                          {unitPrice.toLocaleString()} {currency}
                        </span>
                        <span
                          data-testid={`${testIdPrefix}-remaining-${cardId}`}
                          className={
                            isSoldOut ? 'text-rose-300' : 'text-sky-300'
                          }
                        >
                          {t('shop.supplyRemaining', { count: remaining })}
                        </span>
                        <span
                          data-testid={`${testIdPrefix}-owned-${cardId}`}
                          className="text-slate-400"
                        >
                          {t('shop.supplyOwned', { count: owned })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1 min-w-0 max-w-full shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {VOUCHER_BUY_QUANTITIES.map((qty) => {
                        const disabledReason = isSoldOut
                          ? t('shop.supplySoldOut')
                          : isLocked
                            ? t('supply.lockedHint')
                            : qty > remaining
                              ? t('shop.supplyOverRemaining', {
                                  count: remaining,
                                })
                              : unitPrice * qty > balance
                                ? shortMsg
                                : null;
                        const totalPrice = unitPrice * qty;
                        return (
                          <button
                            key={qty}
                            type="button"
                            data-testid={`${testIdPrefix}-buy-${cardId}-${qty}`}
                            disabled={Boolean(disabledReason)}
                            title={disabledReason ?? undefined}
                            onClick={() =>
                              setPendingTrade({
                                mode: 'buy',
                                currency,
                                valueCard: {
                                  cardId,
                                  kind,
                                  tier,
                                  name,
                                  desc,
                                },
                                qty,
                                unitPrice,
                              })
                            }
                            className={`min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${btnTone}`}
                          >
                            <span>x{qty}</span>
                            <span className="text-[10px] font-normal opacity-85">
                              {totalPrice.toLocaleString()} {currency}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        data-testid={`${testIdPrefix}-buy-${cardId}-max`}
                        disabled={Boolean(maxDisabledReason)}
                        title={maxDisabledReason ?? undefined}
                        onClick={() =>
                          setPendingTrade({
                            mode: 'buy',
                            currency,
                            valueCard: {
                              cardId,
                              kind,
                              tier,
                              name,
                              desc,
                            },
                            qty: maxQty,
                            unitPrice,
                          })
                        }
                        className={`min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${btnTone}`}
                      >
                        <span>{t('shop.supplyMaxBtn', { qty: maxQty })}</span>
                        <span className="text-[10px] font-normal opacity-85">
                          {(maxQty * unitPrice).toLocaleString()} {currency}
                        </span>
                      </button>
                    </div>
                    {rowReason && (
                      <span
                        data-testid={`${testIdPrefix}-reason-${cardId}`}
                        className={`text-[11px] ${
                          isSoldOut ? 'text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        {rowReason}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <div data-testid="supply-shop-panel" className="space-y-3 min-w-0">
      {/* Top 2-button CR / WP Switch + Merged Refresh Line */}
      <div className="rounded-lg border border-slate-800/90 bg-[#0D131D]/95 p-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div
          role="tablist"
          data-testid="supply-area-switch"
          className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 gap-0.5 shrink-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="supply-tab-cr"
            aria-selected={supplyArea === 'CR'}
            onClick={() => setSupplyArea('CR')}
            className={`min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              supplyArea === 'CR'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70'
                : 'text-slate-300 border border-transparent hover:text-slate-100'
            }`}
          >
            {t('shop.supplyTabCr')}
          </button>
          <button
            type="button"
            role="tab"
            data-testid="supply-tab-wp"
            aria-selected={supplyArea === 'WP'}
            onClick={() => setSupplyArea('WP')}
            className={`min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              supplyArea === 'WP'
                ? 'bg-purple-500/20 text-purple-200 border border-purple-400/70'
                : 'text-slate-300 border border-transparent hover:text-slate-100'
            }`}
          >
            {t('shop.supplyTabWp')}
          </button>
        </div>

        <div
          data-testid="supply-refresh-bar"
          className="flex flex-wrap items-center gap-2 min-w-0"
        >
          <span
            data-testid="supply-refresh-counter"
            className="text-xs font-mono-nums font-semibold text-slate-300 whitespace-nowrap"
          >
            {refreshAtLimit ? (
              <>
                {refreshStepDisplay}/{maxRefreshes} ·{' '}
                <span data-testid="supply-refresh-wait" className="text-slate-400 font-normal">
                  {t('shop.supplyRefreshLimitHint', { count: refreshBattlesLeft })}
                </span>
              </>
            ) : (
              t('shop.supplyRefreshLine', {
                current: refreshStepDisplay,
                max: maxRefreshes,
                count: refreshBattlesLeft,
              })
            )}
          </span>
          <button
            type="button"
            data-testid="supply-refresh-btn"
            disabled={Boolean(refreshDisabledReason)}
            title={refreshDisabledReason ?? undefined}
            onClick={handleRefreshSupply}
            className="min-h-[44px] md:min-h-0 md:h-8 px-3 py-1 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-amber-200 text-xs font-mono-nums font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>{t('shop.supplyRefreshBtn', { cost: refreshCostLabel })}</span>
          </button>
        </div>
      </div>

      {/* CREDIT Area */}
      {supplyArea === 'CR' && (
      <>
      <section
        data-testid="supply-credit-section"
        className="space-y-2.5 min-w-0"
      >
        <h2 className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
          {t('shop.supplyAreaCredit', { count: creditCount })}
        </h2>

        {crateCreditRows.length === 0 && groupedFamilies.length === 0 ? (
          <p
            data-testid="supply-shop-empty"
            className="text-sm text-slate-400 py-2 px-1"
          >
            {t('shop.supplyEmpty')}
          </p>
        ) : (
          <div className="space-y-3">
            {crateCreditRows.length > 0 && (
              <section
                data-testid="supply-crate-credit-section"
                className="rounded-lg border border-amber-500/35 bg-[#0D131D]/95 p-3 space-y-2 min-w-0"
              >
                <h3 className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                  {t('shop.crateShopGroup')}
                </h3>
                <div className="divide-y divide-slate-800/80">
                  {crateCreditRows.map((listing) =>
                    renderCrateRow(listing, 'CR', 'crate-credit')
                  )}
                </div>
              </section>
            )}
            {groupedFamilies.map(({ family, rows }) => (
              <section
                key={family}
                data-testid={`supply-family-${family}`}
                className="rounded-lg border border-slate-800/90 bg-[#0D131D]/95 p-3 space-y-2 min-w-0"
              >
                <h3 className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                  {t(`shop.supplyFamily.${family}` as TranslationKey)}
                </h3>

                <div className="divide-y divide-slate-800/80">
                  {rows.map((row) => renderBuyRow(row, 'supply'))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      {/* Value Card Credit Area */}
      {renderValueCardSection(valueCardCreditRows, 'CR', 'value-card-credit')}
      </>
      )}

      {/* WP Area */}
      {supplyArea === 'WP' && (
      <>
      <section
        data-testid="supply-wp-section"
        className="rounded-lg border border-purple-500/35 bg-[#0D131D]/95 p-3 space-y-2 min-w-0"
      >
        <h2 className="text-xs font-display font-bold uppercase tracking-wider text-purple-300">
          {t('shop.supplyAreaWp', {
            count: crateWpRows.length + wpRows.length,
          })}
        </h2>

        {crateWpRows.length === 0 && wpRows.length === 0 ? (
          <p
            data-testid="supply-wp-empty"
            className="text-sm text-slate-400 py-1 px-0.5"
          >
            {t('shop.supplyWpEmpty')}
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {crateWpRows.map((listing) =>
              renderCrateRow(listing, 'WP', 'crate-wp')
            )}
            {wpRows.map((row) => renderBuyRow(row, 'supply-wp'))}
          </div>
        )}
      </section>

      {/* Voucher WP Area */}
      <section
        data-testid="voucher-wp-section"
        className="rounded-lg border border-purple-500/35 bg-[#0D131D]/95 p-3 space-y-2 min-w-0"
      >
        <h2 className="text-xs font-display font-bold uppercase tracking-wider text-purple-300">
          {t('shop.voucherSection', { count: voucherRows.length })}
        </h2>

        {voucherRows.length === 0 ? (
          <p
            data-testid="voucher-wp-empty"
            className="text-sm text-slate-400 py-1 px-0.5"
          >
            {t('shop.voucherEmpty')}
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {voucherRows.map((row) => {
              const { def, name, desc, remaining, owned, unitPrice } = row;
              const isSoldOut = remaining <= 0;
              const maxQty = Math.max(
                0,
                Math.min(
                  remaining,
                  unitPrice > 0
                    ? Math.floor(Math.max(0, warPoints) / unitPrice)
                    : remaining
                )
              );
              const maxDisabledReason = isLocked
                ? t('supply.lockedHint')
                : maxQty > 0
                  ? null
                  : isSoldOut
                    ? t('shop.supplySoldOut')
                    : t('shop.supplyShortWp');
              const rowReason = isSoldOut
                ? t('shop.supplySoldOut')
                : isLocked
                  ? t('supply.lockedHint')
                  : warPoints < unitPrice
                    ? t('shop.supplyShortWp')
                    : null;

              return (
                <div
                  key={def.id}
                  data-testid={`voucher-wp-row-${def.id}`}
                  data-sold-out={isSoldOut ? 'true' : 'false'}
                  className={`py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 ${
                    isSoldOut ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div className="shrink-0 w-9 h-9 rounded border border-purple-500/40 bg-[#080B14] flex items-center justify-center text-purple-300">
                      <Ticket className="w-4 h-4" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-sm md:text-xs font-semibold text-slate-100 truncate">
                          {name}
                        </span>
                        <span className="text-[10px] font-mono-nums px-1.5 py-0.5 rounded bg-purple-950/60 border border-purple-500/30 text-purple-200 shrink-0">
                          {def.kind === 'credit'
                            ? t('shop.voucherKindCredit')
                            : t('shop.voucherKindExp')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-nums">
                        <span className="font-semibold text-purple-300">
                          {unitPrice.toLocaleString()} WP
                        </span>
                        <span
                          data-testid={`voucher-wp-remaining-${def.id}`}
                          className={
                            isSoldOut ? 'text-rose-300' : 'text-sky-300'
                          }
                        >
                          {t('shop.supplyRemaining', { count: remaining })}
                        </span>
                        <span
                          data-testid={`voucher-wp-owned-${def.id}`}
                          className="text-slate-400"
                        >
                          {t('shop.supplyOwned', { count: owned })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1 min-w-0 max-w-full shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {VOUCHER_BUY_QUANTITIES.map((qty) => {
                        const disabledReason = isSoldOut
                          ? t('shop.supplySoldOut')
                          : isLocked
                            ? t('supply.lockedHint')
                            : qty > remaining
                              ? t('shop.supplyOverRemaining', {
                                  count: remaining,
                                })
                              : unitPrice * qty > warPoints
                                ? t('shop.supplyShortWp')
                                : null;
                        const totalPrice = unitPrice * qty;
                        return (
                          <button
                            key={qty}
                            type="button"
                            data-testid={`voucher-wp-buy-${def.id}-${qty}`}
                            disabled={Boolean(disabledReason)}
                            title={disabledReason ?? undefined}
                            onClick={() =>
                              setPendingTrade({
                                mode: 'buy',
                                currency: 'WP',
                                voucher: { def, name, desc },
                                qty,
                                unitPrice,
                              })
                            }
                            className="min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight"
                          >
                            <span>x{qty}</span>
                            <span className="text-[10px] font-normal opacity-85">
                              {totalPrice.toLocaleString()} WP
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        data-testid={`voucher-wp-buy-${def.id}-max`}
                        disabled={Boolean(maxDisabledReason)}
                        title={maxDisabledReason ?? undefined}
                        onClick={() =>
                          setPendingTrade({
                            mode: 'buy',
                            currency: 'WP',
                            voucher: { def, name, desc },
                            qty: maxQty,
                            unitPrice,
                          })
                        }
                        className="min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-mono-nums font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight"
                      >
                        <span>{t('shop.supplyMaxBtn', { qty: maxQty })}</span>
                        <span className="text-[10px] font-normal opacity-85">
                          {(maxQty * unitPrice).toLocaleString()} WP
                        </span>
                      </button>
                    </div>
                    {rowReason && (
                      <span
                        data-testid={`voucher-wp-reason-${def.id}`}
                        className={`text-[11px] ${
                          isSoldOut ? 'text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        {rowReason}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Value Card WP Area */}
      {renderValueCardSection(valueCardWpRows, 'WP', 'value-card-wp')}
      </>
      )}

      {/* Sell Back */}
      {supplyArea === 'CR' && ownedRows.length > 0 && (
        <section
          data-testid="supply-sell-section"
          className="rounded-lg border border-slate-800/90 bg-[#0D131D]/95 p-3 space-y-2 min-w-0"
        >
          <h2 className="text-xs font-display font-bold uppercase tracking-wider text-slate-200">
            {t('shop.supplySellSection')}
          </h2>

          <div className="divide-y divide-slate-800/80">
            {ownedRows.map(({ tpl, owned, unitSellPrice }) => (
              <div
                key={tpl.id}
                data-testid={`supply-sell-row-${tpl.id}`}
                className="py-2 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm md:text-xs font-semibold text-slate-100 truncate">
                    {getSupplyName(tpl.id, t)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-nums">
                    <span className="text-slate-300">
                      {t('shop.supplyOwned', { count: owned })}
                    </span>
                    <span className="text-emerald-300 font-semibold">
                      {t('shop.supplySellUnit', {
                        price: unitSellPrice.toLocaleString(),
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {SELL_QUANTITIES.map((qty) => {
                    const disabled = isLocked || owned < qty;
                    const totalEarned = unitSellPrice * qty;
                    return (
                      <button
                        key={qty}
                        type="button"
                        data-testid={`supply-sell-${tpl.id}-${qty}`}
                        disabled={disabled}
                        onClick={() =>
                          setPendingTrade({
                            mode: 'sell',
                            currency: 'CR',
                            template: tpl,
                            qty,
                            unitPrice: unitSellPrice,
                          })
                        }
                        className="min-h-[38px] md:min-h-[32px] px-2.5 py-1 rounded border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-emerald-200 text-xs font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight"
                      >
                        <span>{t('shop.supplySellBtn', { qty })}</span>
                        <span className="text-[10px] font-mono-nums font-normal opacity-85">
                          +{totalEarned.toLocaleString()} CR
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <SupplyTradeConfirm
        mode={pendingTrade?.mode ?? 'buy'}
        currency={pendingTrade?.currency ?? 'CR'}
        template={pendingTrade?.template ?? null}
        voucher={pendingTrade?.voucher ?? null}
        crate={pendingTrade?.crate ?? null}
        valueCard={pendingTrade?.valueCard ?? null}
        qty={pendingTrade?.qty ?? 1}
        unitPrice={pendingTrade?.unitPrice ?? 0}
        credits={pendingTrade?.currency === 'WP' ? warPoints : credits}
        iconCatalogMods={iconCatalogMods}
        onConfirm={handleConfirmTrade}
        onCancel={() => setPendingTrade(null)}
      />
    </div>
  );
}
