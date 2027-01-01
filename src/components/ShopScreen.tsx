import { BtnIcon } from './BtnIcon';
import { type ReactNode, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Award,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Filter,
  Info,
  KeyRound,
  Lock,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { MECH_CLASS_LIST, STAT_KEYS } from '../data/classes';
import {
  BUFF_CARD_ICON_IDS,
  parseBuffCardId,
} from '../data/buffCards';
import { ITEM_SLOTS, RARITY_META, SHOP_CONFIG } from '../data/items';
import { getCatalogRow } from '../data/iconCatalog';
import {
  getEffectiveMysteryBoxStats,
  getMysteryBoxDescription,
  getMysteryBoxName,
  getMysteryBoxRowById,
  sanitizeMysteryBoxesConfig,
} from '../data/mysteryBoxes';
import { useShowAdditionalInfo } from '../utils/showAdditionalInfo';
import { getBoxCapacity } from '../engine/migration';
import { SHOP_STOCK_CONFIG } from '../data/shopConfig';
import {
  getOpeningCardsList,
  getSkillById,
  getSkillCardPrice,
} from '../data/skills';
import { getEffectiveSpCost } from '../engine/skills';
import {
  getEffectiveItemStats,
  getGearEquippedInstances,
  getItemEquippedByGear,
  getSellPrice,
  validateEquipOnGear,
} from '../engine/equipment';
import {
  getWpShopRefreshInfo,
  hasOperationalShipyard,
} from '../engine/shop';
import {
  getSkillCardChestPriceWp,
  getSkillChestConsumableKind,
  isCardInWpShopStock,
  resolveCardShopConfig,
  sanitizeCardChestStock,
} from '../engine/cardShop';
import { getSupplyStackCap } from '../engine/supplies';
import { getMedalLore, getMedalName, MEDAL_ICON_ID } from '../engine/medals';
import { getPremiumStockView } from '../engine/rookieBoost';
import { formatThousands } from '../utils/numberInput';
import {
  formatEquipValidationReason,
  formatItemTraitsList,
  getBuffCardKindLabel,
  getBuffCardName,
  getClassName,
  getItemInstanceDesc,
  getItemInstanceName,
  getRarityLabel,
  getSkillCategoryLabel,
  getSkillDesc,
  getSkillName,
  getSlotLabel,
  getSlotShort,
  getStatShort,
  useI18n,
} from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type {
  CardShopChestKind,
  EquipmentSlot,
  ItemInstance,
  Language,
  MechClassId,
  ShopItemListing,
  WpMarketOffer,
} from '../types/game';
import { BottomSheet } from './BottomSheet';
import { CatalogIcon } from './CatalogIcon';
import {
  ClassIcon,
  ConsumableIcon,
  getSlotAccentClass,
  SlotIcon,
} from './GameIcons';
import { SkillIcon } from './SkillIcon';
import { SupplyShopPanel } from './SupplyShopPanel';
import { RowActionButton } from './RowActionButton';

type ClassFilter = 'all' | 'usable' | 'universal' | MechClassId;

type NoticeAction = 'gear' | 'skill' | 'consumables' | 'none';

type MobileShopSheetState =
  | { kind: 'buy'; itemId: string }
  | { kind: 'sell'; itemId: string }
  | { kind: 'wp'; cardId: string }
  | { kind: 'wpOffer'; offerId: string }
  | null;

function getWpOfferText(
  lang: Language,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  offer: WpMarketOffer,
  mysteryBoxesCfg?: ReturnType<typeof sanitizeMysteryBoxesConfig> | null
): { name: string; desc: string; avgValueWp?: number } {
  if (offer.kind === 'mystery_box' && offer.boxRowId) {
    const cfg = mysteryBoxesCfg ?? sanitizeMysteryBoxesConfig(undefined);
    const row = getMysteryBoxRowById(offer.boxRowId, cfg);
    if (row) {
      const eff = getEffectiveMysteryBoxStats(row, cfg);
      const avgQty = (eff.amountMin + eff.amountMax) / 2;
      const tierMult = 1 + (eff.jackpotPct / 100) * 0.6;
      const avgValueWp = Math.max(
        1,
        Math.round((offer.wpCost || 10) * Math.max(0.8, Math.min(2.5, (avgQty * tierMult) / Math.max(1, eff.amountMin || 1))))
      );
      return {
        name: getMysteryBoxName(row, cfg, lang),
        desc: getMysteryBoxDescription(row, cfg, lang),
        avgValueWp,
      };
    }
    return {
      name: offer.boxRowId,
      desc: '',
    };
  }
  if (offer.kind === 'buff_card') {
    const parsed = parseBuffCardId(offer.cardId);
    const buffKind = offer.buffKind ?? parsed?.kind ?? 'attack';
    const tier = offer.tier ?? parsed?.tier ?? 1;
    const pct = offer.bonusPct ?? 0;
    const battles = offer.battlesCount ?? 3;
    const statLabel = getBuffCardKindLabel(lang, buffKind);
    return {
      name: getBuffCardName(lang, buffKind, tier),
      desc:
        buffKind === 'dodge'
          ? t('buffCard.effectPointsDesc', { pct, stat: statLabel, battles })
          : t('buffCard.effectDesc', { pct, stat: statLabel, battles }),
    };
  }
  const rarityLabel = offer.minRarity
    ? getRarityLabel(lang, offer.minRarity)
    : '';
  const slotLabel = offer.slot ? getSlotLabel(lang, offer.slot) : '';
  const pct =
    offer.bonusPct ?? SHOP_STOCK_CONFIG.wpOffers.enchantStone.bonusPct;
  const battles =
    offer.battlesCount ?? SHOP_STOCK_CONFIG.wpOffers.expBoost.battlesCount;
  return {
    name: t(`consumable.${offer.kind}.name` as TranslationKey, {
      rarity: rarityLabel,
      slot: slotLabel,
      pct,
      battles,
    }),
    desc: t(`consumable.${offer.kind}.desc` as TranslationKey, {
      rarity: rarityLabel,
      slot: slotLabel,
      pct,
      battles,
    }),
  };
}

export function ShopScreen() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminBoxCapacity = adminConfig.boxCapacity;
  const shopStock = useGameStore((s) => s.shopStock);
  const blackMarketOffer = useGameStore((s) => s.blackMarketOffer);
  const wpMarketOffers = useGameStore((s) => s.wpMarketOffers);
  const cardShopStockWp = useGameStore((s) => s.cardShopStockWp);
  const cardChestStockWp = useGameStore((s) => s.cardChestStockWp);
  const battlesUntilRestock = useGameStore((s) => s.battlesUntilRestock);
  const shopSubTab = useGameStore((s) => s.shopSubTab);
  const setShopSubTab = useGameStore((s) => s.setShopSubTab);
  const buyShopItem = useGameStore((s) => s.buyShopItem);
  const buyBlackMarketOffer = useGameStore((s) => s.buyBlackMarketOffer);
  const refreshShopStock = useGameStore((s) => s.refreshShopStock);
  const buyWpMarketOffer = useGameStore((s) => s.buyWpMarketOffer);
  const refreshWpMarket = useGameStore((s) => s.refreshWpMarket);
  const buyPremiumRookieCard = useGameStore((s) => s.buyPremiumRookieCard);
  const sellItem = useGameStore((s) => s.sellItem);
  const unequipInstanceEverywhere = useGameStore(
    (s) => s.unequipInstanceEverywhere
  );
  const toggleItemLock = useGameStore((s) => s.toggleItemLock);
  const buyOpeningCardAction = useGameStore((s) => s.buyOpeningCardAction);
  const buySkillChestWp = useGameStore((s) => s.buySkillChestWp);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setInventoryFilterState = useGameStore(
    (s) => s.setInventoryFilterState
  );

  const [slotFilter, setSlotFilter] = useState<EquipmentSlot | 'all'>('all');
  const [classFilter, setClassFilter] = useState<ClassFilter>('all');
  const [wpClassFilter, setWpClassFilter] = useState<'all' | MechClassId>('all');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [noticeAction, setNoticeAction] = useState<NoticeAction>('gear');
  const [mobileSheet, setMobileSheet] = useState<MobileShopSheetState>(null);
  const [pendingBoxOffer, setPendingBoxOffer] = useState<WpMarketOffer | null>(
    null
  );
  const showAdditionalInfo = useShowAdditionalInfo();
  const mysteryBoxesCfg = useMemo(
    () => sanitizeMysteryBoxesConfig(adminConfig?.mysteryBoxes),
    [adminConfig?.mysteryBoxes]
  );
  const [premiumConfirmOpen, setPremiumConfirmOpen] = useState(false);
  const [premiumNotice, setPremiumNotice] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [headerInfoOpen, setHeaderInfoOpen] = useState(false);

  const premiumStockView = useMemo(
    () => getPremiumStockView(pilot, adminConfig),
    [pilot, adminConfig]
  );

  const handleConfirmBuyPremiumRookie = () => {
    const res = buyPremiumRookieCard();
    setPremiumConfirmOpen(false);
    if (res.ok) {
      setPremiumNotice({
        text: t('rookieBoost.premiumBoughtSuccess'),
        isError: false,
      });
    } else {
      const reasonKey: TranslationKey =
        res.reason === 'switch_off'
          ? 'rookieBoost.premiumFailReason.switch_off'
          : res.reason === 'no_wp'
            ? 'rookieBoost.premiumFailReason.no_wp'
            : res.reason === 'no_cr'
              ? 'rookieBoost.premiumFailReason.no_cr'
              : 'rookieBoost.premiumFailReason.none';
      setPremiumNotice({
        text: t('rookieBoost.premiumBuyFailed', { reason: t(reasonKey) }),
        isError: true,
      });
    }
  };

  const activeGear = pilot.gears[pilot.activeGearId];
  const equippedOnActive = useMemo(
    () => getGearEquippedInstances(activeGear, pilot.inventory),
    [activeGear, pilot.inventory]
  );

  const shipyardActive = useMemo(() => hasOperationalShipyard(pilot), [pilot]);
  const boxCap = getBoxCapacity({ boxCapacity: adminBoxCapacity });
  const isInventoryFull = pilot.inventory.length >= boxCap;

  const availableShopCount = useMemo(
    () => shopStock.filter((item) => !item.soldOut).length,
    [shopStock]
  );

  const slotStockCounts = useMemo(() => {
    const counts = {} as Record<EquipmentSlot, { avail: number; total: number }>;
    for (const slot of ITEM_SLOTS) {
      counts[slot] = { avail: 0, total: 0 };
    }
    for (const item of shopStock) {
      const bucket = counts[item.slot];
      if (!bucket) continue;
      bucket.total += 1;
      if (!item.soldOut) {
        bucket.avail += 1;
      }
    }
    return counts;
  }, [shopStock]);

  const availableWpOffersCount = useMemo(
    () => wpMarketOffers.filter((offer) => !offer.soldOut).length,
    [wpMarketOffers]
  );

  const filteredStock = useMemo(() => {
    return shopStock.filter((item) => {
      if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
      if (classFilter === 'universal' && item.classRestriction !== null) {
        return false;
      }
      if (classFilter === 'usable') {
        const val = validateEquipOnGear(item, activeGear, pilot.gears);
        if (!val.canEquip) return false;
      } else if (
        classFilter !== 'all' &&
        classFilter !== 'universal' &&
        item.classRestriction !== classFilter
      ) {
        return false;
      }
      return true;
    });
  }, [shopStock, slotFilter, classFilter, activeGear, pilot.gears]);

  const sellableInventoryCount = useMemo(
    () =>
      pilot.inventory.filter(
        (inst) =>
          !inst.locked &&
          getItemEquippedByGear(pilot.gears, inst.instanceId) === null
      ).length,
    [pilot.inventory, pilot.gears]
  );

  const sellSlotCounts = useMemo(() => {
    const counts = {} as Record<EquipmentSlot, number>;
    for (const slot of ITEM_SLOTS) {
      counts[slot] = 0;
    }
    for (const inst of pilot.inventory) {
      counts[inst.slot] = (counts[inst.slot] ?? 0) + 1;
    }
    return counts;
  }, [pilot.inventory]);

  const filteredSellInventory = useMemo(() => {
    return pilot.inventory.filter((inst) => {
      if (slotFilter !== 'all' && inst.slot !== slotFilter) return false;
      return true;
    });
  }, [pilot.inventory, slotFilter]);

  const openingCardsList = useMemo(
    () => getOpeningCardsList(adminConfig),
    [adminConfig]
  );

  const cardShopCfg = useMemo(
    () => resolveCardShopConfig(adminConfig),
    [adminConfig]
  );

  const availableChestKinds = useMemo(
    () =>
      sanitizeCardChestStock(
        cardChestStockWp,
        pilot.ownedOpeningCards,
        adminConfig
      ),
    [cardChestStockWp, pilot.ownedOpeningCards, adminConfig]
  );

  const filteredOpeningCards = useMemo(() => {
    return openingCardsList.filter((card) => {
      if (cardShopCfg.enabled) {
        if (pilot.ownedOpeningCards.includes(card.id)) return false;
        if (!isCardInWpShopStock(card.id, cardShopStockWp, adminConfig)) {
          return false;
        }
      }
      if (wpClassFilter !== 'all' && card.classId !== wpClassFilter) {
        return false;
      }
      return true;
    });
  }, [
    openingCardsList,
    wpClassFilter,
    cardShopCfg.enabled,
    pilot.ownedOpeningCards,
    cardShopStockWp,
    adminConfig,
  ]);

  const handleBuy = (item: ShopItemListing) => {
    if (item.soldOut || isInventoryFull || pilot.credits < item.price) return;
    const res = buyShopItem(item.instanceId);
    if (res.ok) {
      setNoticeAction('gear');
      setNoticeText(
        t('shop.boughtMsg', {
          item: getItemInstanceName(lang, item),
          price: item.price.toLocaleString(),
        })
      );
      setMobileSheet(null);
    }
  };

  const handleBuyBlackMarket = () => {
    if (!blackMarketOffer || blackMarketOffer.soldOut) return;
    if (pilot.credits < blackMarketOffer.creditPrice) return;
    const res = buyBlackMarketOffer();
    if (res.ok) {
      setNoticeAction('none');
      setNoticeText(
        t('shop.blackMarketBoughtMsg', {
          name: getMedalName(blackMarketOffer.tier, lang),
          price: blackMarketOffer.creditPrice.toLocaleString(),
        })
      );
    }
  };

  const handleRefresh = () => {
    const res = refreshShopStock();
    if (res.ok) {
      setNoticeAction('none');
      setNoticeText(t('shop.refreshedMsg'));
    }
  };

  const handleSell = (inst: ItemInstance) => {
    const name = getItemInstanceName(lang, inst, true);
    const res = sellItem(inst.instanceId);
    if (res.ok) {
      setNoticeAction('gear');
      setNoticeText(
        t('shop.soldMsg', {
          item: name,
          price: res.creditsEarned.toLocaleString(),
        })
      );
      setMobileSheet(null);
    }
  };

  const handleBuyOpeningCard = (cardId: string, skillId: string) => {
    const res = buyOpeningCardAction(cardId);
    if (res.ok) {
      setNoticeAction('skill');
      setNoticeText(
        t('shop.cardBoughtMsg', {
          skill: getSkillName(lang, skillId),
          cost: res.cost,
        })
      );
      setMobileSheet(null);
    }
  };

  const handleBuySkillChest = (chestKind: CardShopChestKind) => {
    const res = buySkillChestWp(chestKind);
    if (res.ok) {
      const consumableKind = getSkillChestConsumableKind(chestKind);
      setNoticeAction('consumables');
      setNoticeText(
        t('shop.wpBoughtOfferFeedback', {
          name: t(`consumable.${consumableKind}.name`),
        })
      );
      return;
    }
    setNoticeAction('none');
    if (res.reason === 'full') {
      setNoticeText(t('shop.crateFullCap', { cap: getSupplyStackCap(adminConfig) }));
    } else if (res.reason === 'locked') {
      setNoticeText(t('supply.lockedHint'));
    } else if (res.reason === 'no_funds') {
      setNoticeText(t('shop.supplyShortWp'));
    } else {
      setNoticeText(t('shop.crateBuyFailed'));
    }
  };

  const executeBuyWpOffer = (offer: WpMarketOffer) => {
    if (offer.soldOut || (pilot.warPoints ?? 0) < offer.wpCost) return;
    const res = buyWpMarketOffer(offer.id);
    if (res.ok) {
      const { name } = getWpOfferText(lang, t, offer, mysteryBoxesCfg);
      setNoticeAction('consumables');
      setNoticeText(t('shop.wpBoughtOfferFeedback', { name }));
      setMobileSheet(null);
      setPendingBoxOffer(null);
    }
  };

  const handleBuyWpOffer = (offer: WpMarketOffer) => {
    if (offer.soldOut || (pilot.warPoints ?? 0) < offer.wpCost) return;
    if (offer.kind === 'mystery_box') {
      setPendingBoxOffer(offer);
      return;
    }
    executeBuyWpOffer(offer);
  };

  const handleRefreshWp = () => {
    const res = refreshWpMarket();
    if (res.ok) {
      setNoticeAction('none');
      setNoticeText(t('shop.wpRefreshedMsg'));
    }
  };

  const refreshCostCredits = SHOP_STOCK_CONFIG.refreshCostCredits;
  const wpRefreshInfo = getWpShopRefreshInfo(
    pilot.wpShopRefreshCount,
    adminConfig?.wpRefresh
  );
  const canRefresh = pilot.credits >= refreshCostCredits;
  const hasEnoughWpForRefresh = (pilot.warPoints ?? 0) >= wpRefreshInfo.cost;
  const canRefreshWp = !wpRefreshInfo.exhausted && hasEnoughWpForRefresh;
  const wpRefreshInsufficientHint =
    !wpRefreshInfo.exhausted && !hasEnoughWpForRefresh
      ? t('shop.insufficientWp', { cost: wpRefreshInfo.cost })
      : null;
  const ownedCardsCount = pilot.ownedOpeningCards.length;

  const activeSlotAvail =
    slotFilter === 'all' ? availableShopCount : slotStockCounts[slotFilter].avail;
  const activeSlotTotal =
    slotFilter === 'all' ? shopStock.length : slotStockCounts[slotFilter].total;

  const activeBuyItem =
    mobileSheet?.kind === 'buy'
      ? shopStock.find((it) => it.instanceId === mobileSheet.itemId) ?? null
      : null;

  const activeSellItem =
    mobileSheet?.kind === 'sell'
      ? pilot.inventory.find((it) => it.instanceId === mobileSheet.itemId) ?? null
      : null;

  const activeWpCard =
    mobileSheet?.kind === 'wp'
      ? openingCardsList.find((c) => c.id === mobileSheet.cardId) ?? null
      : null;

  const activeWpOffer =
    mobileSheet?.kind === 'wpOffer'
      ? wpMarketOffers.find((o) => o.id === mobileSheet.offerId) ?? null
      : null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-[1400px] p-3 sm:p-5 space-y-3.5 sm:space-y-4">
        {/* Header Bar */}
        <div className="rounded-lg border border-slate-800/90 bg-[#0D131D]/95 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
                {t('shop.title')}
              </h1>
              <button
                type="button"
                data-testid="shop-header-info-btn"
                aria-expanded={headerInfoOpen}
                aria-label={t('shop.title')}
                onClick={() => setHeaderInfoOpen((v) => !v)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] rounded-full border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  headerInfoOpen
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <Info className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
            {headerInfoOpen && (
              <p
                data-testid="shop-header-info-text"
                className="text-xs text-slate-300 rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 leading-snug"
              >
                {t('shop.subtitle', {
                  refreshCost: refreshCostCredits,
                  ratio: Math.round(SHOP_CONFIG.sellPriceRatio * 100),
                })}
              </p>
            )}

            {/* Restock Countdown, Shipyard Bonus & Cargo Status Tags */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                data-testid="shop-restock-countdown"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700/80 bg-slate-900/90 text-slate-300"
              >
                <Clock className="w-3 h-3 text-sky-400 shrink-0" />
                <span>
                  {t('shop.restockCountdown', { n: battlesUntilRestock })}
                </span>
              </span>

              {shipyardActive && (
                <span
                  data-testid="shop-shipyard-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold"
                >
                  <Anchor className="w-3 h-3 shrink-0" />
                  <span>
                    {t('shop.shipyardBonusBadge', {
                      n: SHOP_STOCK_CONFIG.shipyardStockBonus,
                    })}
                  </span>
                </span>
              )}

              {shopSubTab === 'buy' && (
                <span
                  data-testid={
                    isInventoryFull ? 'shop-cargo-full-tag' : 'shop-cargo-tag'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono-nums ${
                    isInventoryFull
                      ? 'border-rose-500/60 bg-rose-500/15 text-rose-200 font-semibold'
                      : 'border-slate-700/80 bg-slate-900/90 text-slate-400'
                  }`}
                >
                  <Package className="w-3 h-3 shrink-0" />
                  <span>
                    {isInventoryFull
                      ? t('shop.cargoFullTag', {
                          count: pilot.inventory.length,
                          max: boxCap,
                        })
                      : t('shop.cargoCount', {
                          count: pilot.inventory.length,
                          max: boxCap,
                        })}
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {shopSubTab === 'buy' && (
              <button
                type="button"
                data-testid="shop-refresh-btn"
                disabled={!canRefresh}
                onClick={handleRefresh}
                className="min-h-[44px] md:min-h-0 md:h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg md:rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:bg-slate-900 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-sky-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {t('shop.refreshStock', { cost: refreshCostCredits })}
                </span>
              </button>
            )}

            <div className="w-full md:w-auto grid grid-cols-4 md:flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
              <button
                type="button"
                data-testid="shop-tab-buy"
                onClick={() => {
                  setShopSubTab('buy');
                  setNoticeText(null);
                }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-1.5 md:px-3 inline-flex items-center justify-center gap-1 md:gap-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shopSubTab === 'buy'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <ShoppingBag className="hidden md:block w-3.5 h-3.5 shrink-0" />
                <span className="md:hidden">{t('shop.tabBuyShort')}</span>
                <span className="hidden md:inline truncate">
                  {t('shop.tabBuy', { count: availableShopCount })}
                </span>
              </button>

              <button
                type="button"
                data-testid="shop-tab-sell"
                onClick={() => {
                  setShopSubTab('sell');
                  setNoticeText(null);
                }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-1.5 md:px-3 inline-flex items-center justify-center gap-1 md:gap-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shopSubTab === 'sell'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <Coins className="hidden md:block w-3.5 h-3.5 shrink-0" />
                <span className="md:hidden">{t('shop.tabSellShort')}</span>
                <span className="hidden md:inline truncate">
                  {t('shop.tabSell', { count: sellableInventoryCount })}
                </span>
              </button>

              <button
                type="button"
                data-testid="shop-tab-wp"
                onClick={() => {
                  setShopSubTab('warpoints');
                  setNoticeText(null);
                }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-1.5 md:px-3 inline-flex items-center justify-center gap-1 md:gap-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shopSubTab === 'warpoints'
                    ? 'bg-purple-500 text-white'
                    : 'text-purple-300 hover:text-purple-100'
                }`}
              >
                <Award className="hidden md:block w-3.5 h-3.5 shrink-0" />
                <span className="md:hidden">{t('shop.tabWpOnly')}</span>
                <span className="hidden md:inline truncate">
                  {t('shop.tabWpShort', { count: availableWpOffersCount })}
                </span>
              </button>

              <button
                type="button"
                data-testid="shop-tab-supply"
                onClick={() => { setShopSubTab('supply'); setNoticeText(null); }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-1.5 md:px-3 inline-flex items-center justify-center gap-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shopSubTab === 'supply' ? 'bg-emerald-500 text-slate-950' : 'text-emerald-300 hover:text-emerald-100'
                }`}
              >
                <Package className="hidden md:block w-3.5 h-3.5 shrink-0" />
                <span>{t('shop.tabSupply')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Feedback */}
        {noticeText && (
          <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm md:text-xs text-emerald-200">
            <span>{noticeText}</span>
            {noticeAction !== 'none' && (
              <button data-tone="grow"
                type="button"
                onClick={() => {
                  if (noticeAction === 'consumables') {
                    setInventoryFilterState({ slot: 'consumables' });
                    setActiveTab('gear');
                  } else {
                    setActiveTab(noticeAction === 'skill' ? 'skill' : 'gear');
                  }
                }}
                className="min-h-[36px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              ><BtnIcon n="upgrade" gap />
                {noticeAction === 'skill'
                  ? t('shop.goToSkillTab')
                  : noticeAction === 'consumables'
                  ? t('shop.goToConsumables')
                  : t('shop.equipInHangar')}
              </button>
            )}
          </div>
        )}

        {/* Non-blocking Full Inventory Banner in Buy tab */}
        {shopSubTab === 'buy' && isInventoryFull && (
          <div
            data-testid="shop-cargo-full-banner"
            className="rounded border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {t('shop.cargoFullHint', {
                  count: pilot.inventory.length,
                  max: boxCap,
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShopSubTab('sell')}
              className="font-semibold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              {t('shop.tabSell', { count: sellableInventoryCount })} →
            </button>
          </div>
        )}

        {/* Filters for Buy / Sell */}
        {(shopSubTab === 'buy' || shopSubTab === 'sell') && (() => {
          const activeFilterParts: string[] = [];
          if (slotFilter !== 'all') {
            activeFilterParts.push(getSlotShort(lang, slotFilter));
          }
          if (shopSubTab === 'buy' && classFilter !== 'all') {
            const clsLabel =
              classFilter === 'usable'
                ? t('shop.usableNow', {
                    class: getClassName(lang, activeGear.classId),
                    level: activeGear.level,
                  })
                : classFilter === 'universal'
                  ? t('shop.universal')
                  : getClassName(lang, classFilter);
            activeFilterParts.push(clsLabel);
          }
          const activeFilterLabel =
            activeFilterParts.length > 0
              ? activeFilterParts.join(' · ')
              : t('shop.filterDefaultLabel');
          const hasActiveFilter = activeFilterParts.length > 0;

          return (
            <>
              {/* Phone collapsed filter trigger (< md) */}
              <div className="md:hidden flex items-center justify-between gap-2 min-w-0">
                <button data-tone="see"
                  type="button"
                  data-testid="shop-filter-open-btn"
                  onClick={() => setFilterSheetOpen(true)}
                  className={`min-h-[44px] flex-1 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
                    hasActiveFilter
                      ? 'border-amber-400/80 bg-amber-500/15 text-amber-100'
                      : 'border-slate-700 bg-[#0D131D]/95 text-slate-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Filter className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t('shop.filterBtn', { label: activeFilterLabel })}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 opacity-75" />
                </button>
                {shopSubTab === 'buy' && (
                  <span className="text-[11px] font-mono-nums text-slate-400 shrink-0 whitespace-nowrap">
                    {activeSlotAvail}/{activeSlotTotal}
                  </span>
                )}
              </div>

              {/* Desktop/tablet inline filter rows (md+ unchanged) */}
              <div className="hidden md:block rounded-lg border border-slate-800/90 bg-[#0D131D]/95 p-3 sm:p-4 space-y-2.5">
                <div
                  data-testid="shop-slot-tabs"
                  className="flex flex-wrap items-center gap-1.5"
                  role="tablist"
                >
              <button data-tone="see"
                type="button"
                data-testid="shop-slot-tab-all"
                onClick={() => setSlotFilter('all')}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  slotFilter === 'all'
                    ? 'bg-slate-800 border-amber-400/80 text-slate-50'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <SlotIcon slot="all" className="w-3.5 h-3.5 shrink-0" />
                <span>{t('shop.allSlots')}</span>
                <span className="font-mono-nums text-[11px] opacity-80">
                  {shopSubTab === 'buy'
                    ? `(${availableShopCount}/${shopStock.length})`
                    : `(${pilot.inventory.length})`}
                </span>
              </button>

              {ITEM_SLOTS.map((slot) => {
                const counts = slotStockCounts[slot];
                return (
                  <button
                    key={slot}
                    type="button"
                    data-testid={`shop-slot-tab-${slot}`}
                    onClick={() => setSlotFilter(slot)}
                    className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      slotFilter === slot
                        ? 'bg-slate-800 border-amber-400/80 text-slate-50'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <SlotIcon slot={slot} className="w-3.5 h-3.5 shrink-0" />
                    <span className="md:hidden">{getSlotShort(lang, slot)}</span>
                    <span className="hidden md:inline">
                      {getSlotLabel(lang, slot)}
                    </span>
                    <span className="font-mono-nums text-[11px] opacity-80">
                      {shopSubTab === 'buy'
                        ? `(${counts.avail}/${counts.total})`
                        : `(${sellSlotCounts[slot]})`}
                    </span>
                  </button>
                );
              })}
            </div>

            {shopSubTab === 'buy' && (
              <div
                data-testid="shop-class-tabs"
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80"
              >
                <div className="flex flex-wrap items-center gap-1.5" role="tablist">
                  {(
                    [
                      {
                        id: 'all',
                        label: t('common.allClasses'),
                        icon: (
                          <ClassIcon
                            classId="all"
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      },
                      {
                        id: 'usable',
                        label: t('shop.usableNow', {
                          className: getClassName(lang, activeGear.classId),
                          level: activeGear.level,
                        }),
                        icon: (
                          <ClassIcon
                            classId={activeGear.classId}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      },
                      {
                        id: 'universal',
                        label: t('shop.universal'),
                        icon: (
                          <ClassIcon
                            classId="general"
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      },
                      ...MECH_CLASS_LIST.map((c) => ({
                        id: c.id as ClassFilter,
                        label: t('shop.classLockedFilter', {
                          className: getClassName(lang, c.id),
                        }),
                        icon: (
                          <ClassIcon
                            classId={c.id}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      })),
                    ] as Array<{
                      id: ClassFilter;
                      label: string;
                      icon: ReactNode;
                    }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`shop-class-tab-${opt.id}`}
                      onClick={() => setClassFilter(opt.id)}
                      className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                        classFilter === opt.id
                          ? 'bg-slate-800 border-sky-400/80 text-slate-50'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>

                <span
                  data-testid="shop-active-slot-stock"
                  className="text-[11px] font-mono-nums text-slate-400"
                >
                  {t('shop.stockAvailable', {
                    avail: activeSlotAvail,
                    total: activeSlotTotal,
                  })}
                </span>
              </div>
            )}
              </div>
            </>
          );
        })()}

        {shopSubTab === 'supply' && (
          <SupplyShopPanel onNotice={(msg) => { setNoticeAction('none'); setNoticeText(msg); }} />
        )}

        {/* WAR POINT SHOP: ROTATING RANDOM OFFERS + OPENING CARDS */}
        {shopSubTab === 'warpoints' && (
          <div className="space-y-4">
            {/* WP Header Summary */}
            <div className="rounded-lg border border-purple-500/40 bg-[#100D1E]/95 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-purple-300 font-display text-lg font-bold">
                  <KeyRound className="w-5 h-5" />
                  <span>
                    {t('shop.tabWarPoints', {
                      owned: ownedCardsCount,
                      total: openingCardsList.length,
                    })}
                  </span>
                </div>
                <p className="text-sm md:text-xs text-slate-300 leading-relaxed">
                  {t('shop.wpIntro')}
                </p>
              </div>

              <div className="rounded-md border border-purple-500/40 bg-[#080B14] px-3.5 py-2 text-right font-mono-nums">
                <div className="text-[11px] text-slate-400">
                  {t('shop.availableWp')}
                </div>
                <div className="text-lg sm:text-xl font-bold text-purple-300 flex items-center gap-1.5">
                  <Award className="w-5 h-5 text-purple-400" />
                  <span>{(pilot.warPoints ?? 0).toLocaleString()} WP</span>
                </div>
              </div>
            </div>

            {/* Premium Zone ("Khu Cao cấp") — shown ONLY when premium stock is present */}
            {premiumNotice && (
              <div
                role="status"
                data-testid="shop-wp-premium-notice"
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 min-w-0 ${
                  premiumNotice.isError
                    ? 'border-rose-500/50 bg-rose-950/35 text-rose-200'
                    : 'border-emerald-500/50 bg-emerald-950/35 text-emerald-200'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0 break-words">
                  {premiumNotice.isError ? (
                    <AlertTriangle
                      className="w-4 h-4 text-rose-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check
                      className="w-4 h-4 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{premiumNotice.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPremiumNotice(null)}
                  aria-label={t('common.close')}
                  className="text-slate-400 hover:text-slate-100 px-1.5 py-1 cursor-pointer shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            {premiumStockView.present && (
              <section
                data-testid="shop-wp-premium-section"
                className="rounded-lg border-2 border-amber-400/75 bg-gradient-to-r from-amber-950/45 via-[#181207]/95 to-[#0D131D]/95 p-3.5 sm:p-4 space-y-3 shadow-[0_0_16px_rgba(251,191,36,0.14)] min-w-0"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles
                      className="w-4 h-4 text-amber-300 shrink-0"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-lg font-bold tracking-wide text-amber-200">
                      {t('rookieBoost.premiumZoneTitle')}
                    </h2>
                  </div>
                  <p className="text-xs text-amber-200/75 break-words">
                    {t('rookieBoost.premiumZoneDesc')}
                  </p>
                </div>

                <div
                  data-testid="shop-wp-premium-tile"
                  className="rounded-lg border border-amber-400/60 bg-[#0B1018]/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-start gap-2 min-w-0">
                      <Sparkles
                        className="w-4 h-4 text-amber-300 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="font-bold text-sm text-amber-100 break-words">
                        {t('rookieBoost.cardName')}
                      </div>
                    </div>
                    <div
                      data-testid="shop-wp-premium-price"
                      className="text-xs font-mono-nums font-bold text-amber-300 pl-6 break-words"
                    >
                      {t('rookieBoost.premiumPriceLine', {
                        wp: formatThousands(premiumStockView.priceWp),
                        cr: formatThousands(premiumStockView.priceCr),
                      })}
                    </div>
                    <div
                      data-testid="shop-wp-premium-time"
                      className="inline-flex items-center gap-1.5 text-xs text-slate-300 pl-6 break-words"
                    >
                      <Clock
                        className="w-3.5 h-3.5 text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {t('rookieBoost.premiumTimeLine', {
                          months: formatThousands(premiumStockView.monthsLeft),
                          refreshes: formatThousands(
                            premiumStockView.refreshesLeft
                          ),
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                    <button data-tone="buy"
                      type="button"
                      data-testid="shop-wp-premium-buy-btn"
                      disabled={!premiumStockView.canBuy}
                      onClick={() => setPremiumConfirmOpen(true)}
                      className="w-full sm:w-auto min-h-[44px] px-5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer"
                    ><BtnIcon n="buy" gap />
                      {t('rookieBoost.premiumBuyBtn')}
                    </button>
                    {!premiumStockView.canBuy && (
                      <div
                        data-testid="shop-wp-premium-missing"
                        className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-mono-nums break-words"
                      >
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {[
                            premiumStockView.missingWp > 0
                              ? t('rookieBoost.missingWp', {
                                  amount: formatThousands(
                                    premiumStockView.missingWp
                                  ),
                                })
                              : null,
                            premiumStockView.missingCr > 0
                              ? t('rookieBoost.missingCr', {
                                  amount: formatThousands(
                                    premiumStockView.missingCr
                                  ),
                                })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Section A: Rotating War Point Offers */}
            <section
              data-testid="shop-wp-rotating-section"
              className="rounded-lg border border-purple-500/35 bg-[#0D131D]/95 p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
                    <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">
                      {t('shop.wpRotatingTitle')}
                    </h2>
                    <span
                      data-testid="shop-wp-stock-badge"
                      className="px-2 py-0.5 rounded border border-purple-500/40 bg-purple-500/15 text-purple-200 font-mono-nums text-[11px] font-semibold"
                    >
                      {t('shop.stockAvailable', {
                        avail: availableWpOffersCount,
                        total: wpMarketOffers.length,
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {t('shop.wpRotatingDesc')}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <button
                    type="button"
                    data-testid="shop-wp-refresh-btn"
                    disabled={!canRefreshWp}
                    title={wpRefreshInsufficientHint ?? undefined}
                    onClick={handleRefreshWp}
                    className="min-h-[44px] md:min-h-0 md:h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg md:rounded border border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 disabled:bg-slate-900 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-purple-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {wpRefreshInfo.exhausted
                        ? t('shop.wpRefreshExhausted', {
                            max: wpRefreshInfo.max,
                          })
                        : wpRefreshInfo.isFree
                        ? t('shop.wpRefreshFreeBtn', {
                            left: wpRefreshInfo.leftFree,
                            free: wpRefreshInfo.freeTotal,
                          })
                        : t('shop.wpRefreshBtn', {
                            cost: wpRefreshInfo.cost,
                            used: wpRefreshInfo.used,
                            max: wpRefreshInfo.max,
                          })}
                    </span>
                  </button>
                  {wpRefreshInsufficientHint && (
                    <span
                      data-testid="shop-wp-refresh-hint"
                      className="text-[11px] text-amber-400"
                    >
                      {wpRefreshInsufficientHint}
                    </span>
                  )}
                </div>
              </div>

              {wpMarketOffers.length === 0 ? (
                <div className="rounded border border-slate-800 bg-[#080C14] p-6 text-center text-xs text-slate-400">
                  {t('shop.wpNoOffers')}
                </div>
              ) : (
                <>
                  {/* Mobile Rotating WP List (< md) */}
                  <div className="md:hidden divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#080C14] overflow-hidden">
                    {wpMarketOffers.map((offer) => {
                      const { name } = getWpOfferText(
                        lang,
                        t,
                        offer,
                        mysteryBoxesCfg
                      );
                      const isSoldOut = Boolean(offer.soldOut);
                      const wpBal = pilot.warPoints ?? 0;
                      const canAffordWp = wpBal >= offer.wpCost;
                      return (
                        <div
                          key={offer.id}
                          className={`w-full min-h-[64px] px-3 py-2 flex items-center justify-between gap-2.5 ${
                            isSoldOut ? 'opacity-65' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setMobileSheet({ kind: 'wpOffer', offerId: offer.id })
                            }
                            className="flex items-center gap-3 min-w-0 flex-1 text-left py-1 active:bg-slate-800/70 rounded cursor-pointer"
                          >
                            <div
                              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                                offer.kind === 'equipment_crate' && offer.minRarity
                                  ? `${RARITY_META[offer.minRarity].borderClass} ${RARITY_META[offer.minRarity].bgTintClass} ${RARITY_META[offer.minRarity].textClass}`
                                  : 'border-purple-400/50 bg-purple-500/15 text-purple-300'
                              }`}
                            >
                              {offer.kind === 'buff_card' && offer.buffKind ? (
                                <CatalogIcon
                                  row={
                                    getCatalogRow(
                                      BUFF_CARD_ICON_IDS[offer.buffKind],
                                      adminConfig.iconCatalogMods
                                    ) ?? null
                                  }
                                  size="sm"
                                  showBadges={false}
                                  showArrowBadge={false}
                                />
                              ) : (
                                <ConsumableIcon
                                  kind={offer.kind}
                                  className="w-5 h-5"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-100 truncate">
                                {name}
                              </div>
                              <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                                {offer.slot && (
                                  <SlotIcon
                                    slot={offer.slot}
                                    className="w-3 h-3 shrink-0"
                                  />
                                )}
                                <span>
                                  {offer.slot
                                    ? getSlotLabel(lang, offer.slot)
                                    : t('inv.tabConsumables')}
                                </span>
                              </div>
                            </div>
                          </button>

                          <RowActionButton
                            testId={`shop-wp-offer-row-action-${offer.id}`}
                            label={
                              isSoldOut
                                ? t('rowAction.soldOut')
                                : t('rowAction.buy')
                            }
                            sub={
                              isSoldOut
                                ? undefined
                                : canAffordWp
                                ? `${offer.wpCost} WP`
                                : t('rowAction.shortWp', {
                                    amount: (offer.wpCost - wpBal).toLocaleString(),
                                  })
                            }
                            tone="wp"
                            blocked={isSoldOut || !canAffordWp}
                            onClick={() => handleBuyWpOffer(offer)}
                            onBlockedClick={() =>
                              setMobileSheet({ kind: 'wpOffer', offerId: offer.id })
                            }
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Rotating WP Grid (>= md) */}
                  <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-3">
                    {wpMarketOffers.map((offer) => {
                      const { name, desc, avgValueWp } = getWpOfferText(
                        lang,
                        t,
                        offer,
                        mysteryBoxesCfg
                      );
                      const isSoldOut = Boolean(offer.soldOut);
                      const canAffordWp = (pilot.warPoints ?? 0) >= offer.wpCost;
                      const rarityStyle =
                        offer.kind === 'equipment_crate' && offer.minRarity
                          ? RARITY_META[offer.minRarity]
                          : null;

                      return (
                        <div
                          key={offer.id}
                          data-testid={`wp-offer-card-${offer.id}`}
                          className={`rounded-lg border p-3.5 flex flex-col justify-between gap-3 bg-[#080C14] ${
                            isSoldOut
                              ? 'border-slate-800 opacity-60'
                              : rarityStyle
                              ? rarityStyle.borderClass
                              : 'border-purple-500/40'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div
                                  className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${
                                    rarityStyle
                                      ? `${rarityStyle.borderClass} ${rarityStyle.bgTintClass} ${rarityStyle.textClass}`
                                      : 'border-purple-400/50 bg-purple-500/15 text-purple-300'
                                  }`}
                                >
                                  {offer.kind === 'buff_card' && offer.buffKind ? (
                                    <CatalogIcon
                                      row={
                                        getCatalogRow(
                                          BUFF_CARD_ICON_IDS[offer.buffKind],
                                          adminConfig.iconCatalogMods
                                        ) ?? null
                                      }
                                      size="sm"
                                      showBadges={false}
                                      showArrowBadge={false}
                                    />
                                  ) : (
                                    <ConsumableIcon
                                      kind={offer.kind}
                                      className="w-5 h-5"
                                    />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <h3
                                    className={`font-display text-base font-bold leading-tight ${
                                      rarityStyle
                                        ? rarityStyle.textClass
                                        : 'text-slate-100'
                                    }`}
                                  >
                                    {name}
                                  </h3>
                                  {offer.slot && (
                                    <div className="inline-flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                      <SlotIcon
                                        slot={offer.slot}
                                        className={`w-3 h-3 shrink-0 ${getSlotAccentClass(
                                          offer.slot
                                        )}`}
                                      />
                                      <span>{getSlotLabel(lang, offer.slot)}</span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {isSoldOut && (
                                <span
                                  data-testid="shop-sold-out-badge"
                                  className="px-2 py-0.5 rounded border border-slate-700 bg-slate-800 text-[10px] font-bold text-slate-300 shrink-0"
                                >
                                  {t('shop.soldOut')}
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-400 leading-relaxed">
                              {desc}
                            </p>
                            {offer.kind === 'mystery_box' && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-nums">
                                <span
                                  data-testid={`wp-box-stock-${offer.id}`}
                                  className="text-slate-300"
                                >
                                  {t('shop.wp.boxStock', {
                                    stock: Math.max(0, offer.stock ?? 0),
                                  })}
                                </span>
                                {showAdditionalInfo &&
                                  typeof avgValueWp === 'number' && (
                                    <span
                                      data-testid={`wp-box-avg-${offer.id}`}
                                      className="text-amber-300"
                                    >
                                      {t('shop.wp.boxAvgValue', {
                                        val: avgValueWp.toLocaleString(
                                          lang === 'vi' ? 'vi-VN' : 'en-US'
                                        ),
                                      })}
                                    </span>
                                  )}
                              </div>
                            )}
                          </div>

                          <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                            <div className="font-mono-nums text-sm font-bold text-purple-300 flex items-center gap-1">
                              <Award className="w-4 h-4 text-purple-400" />
                              <span>{offer.wpCost} WP</span>
                            </div>

                            <button data-tone="buy"
                              type="button"
                              disabled={isSoldOut || !canAffordWp}
                              onClick={() => handleBuyWpOffer(offer)}
                              className="h-9 px-3.5 rounded bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                            ><BtnIcon n="buy" gap />
                              {isSoldOut
                                ? t('shop.soldOut')
                                : canAffordWp
                                ? t('shop.buyOfferBtn', { cost: offer.wpCost })
                                : t('shop.insufficientWp', {
                                    cost: offer.wpCost,
                                  })}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            {/* Section B: Class Skill Opening Cards */}
            <section
              data-testid="shop-wp-cards-section"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">
                    {t('shop.wpOpeningCardsTitle')}
                  </h2>
                  <span className="font-mono-nums text-xs text-slate-400">
                    ({ownedCardsCount}/{openingCardsList.length})
                  </span>
                </div>
              </div>

              {/* WP Class Filter Tabs (Wrapped with shared ClassIcon) */}
              <div
                data-testid="shop-wp-class-tabs"
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
              >
                <button
                  type="button"
                  data-testid="shop-wp-class-tab-all"
                  onClick={() => setWpClassFilter('all')}
                  className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    wpClassFilter === 'all'
                      ? 'bg-slate-800 border-purple-400/80 text-slate-50'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ClassIcon classId="all" className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('common.allClasses')}</span>
                </button>
                {MECH_CLASS_LIST.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    data-testid={`shop-wp-class-tab-${cls.id}`}
                    onClick={() => setWpClassFilter(cls.id)}
                    className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      wpClassFilter === cls.id
                        ? 'bg-slate-800 border-purple-400/80 text-slate-50'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ClassIcon
                      classId={cls.id}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>{getClassName(lang, cls.id)}</span>
                  </button>
                ))}
              </div>

              {availableChestKinds.length > 0 && (
                <div
                  data-testid="shop-wp-chests-group"
                  className="rounded-lg border border-purple-500/35 bg-[#0D131D]/95 p-3 space-y-2"
                >
                  <div className="text-xs font-display font-bold uppercase tracking-wider text-purple-300">
                    {t('shop.skillChestsGroup')}
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {availableChestKinds.map((chestKind) => {
                      const consumableKind =
                        getSkillChestConsumableKind(chestKind);
                      const price = getSkillCardChestPriceWp(
                        chestKind,
                        adminConfig
                      );
                      const canAfford = (pilot.warPoints ?? 0) >= price;
                      const isActive = chestKind === 'active';
                      return (
                        <div
                          key={chestKind}
                          data-testid={`shop-wp-chest-row-${chestKind}`}
                          className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'border-orange-500/50 bg-orange-500/15'
                                  : 'border-cyan-500/50 bg-cyan-500/15'
                              }`}
                            >
                              <ConsumableIcon
                                kind={consumableKind}
                                className="w-4 h-4"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm md:text-xs font-bold text-slate-100 truncate">
                                {t(`consumable.${consumableKind}.name`)}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {t(`consumable.${consumableKind}.desc`)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              data-testid={`shop-wp-chest-price-${chestKind}`}
                              className={`font-mono-nums text-xs font-bold ${
                                canAfford ? 'text-purple-300' : 'text-red-400'
                              }`}
                            >
                              {price.toLocaleString()} WP
                            </span>
                            <button data-tone="buy"
                              type="button"
                              data-testid={`shop-wp-chest-buy-${chestKind}`}
                              disabled={!canAfford}
                              onClick={() => handleBuySkillChest(chestKind)}
                              className="min-h-[36px] md:min-h-0 md:h-8 px-3 rounded bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                            ><BtnIcon n="buy" gap />
                              {t('shop.skillChestBuyBtn')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredOpeningCards.length === 0 ? (
                <p
                  data-testid="shop-wp-cards-empty"
                  className="rounded-lg border border-slate-800 bg-[#0D131D]/95 px-4 py-3 text-xs text-slate-400"
                >
                  {t('shop.wpOpeningCardsEmpty')}
                </p>
              ) : (
                <>
                  {/* Mobile Opening Cards List (< md) */}
                  <div className="md:hidden divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0D131D]/95 overflow-hidden">
                    {filteredOpeningCards.map((card) => {
                      const skill = getSkillById(card.skillId, adminConfig);
                  if (!skill) return null;
                  const isOwned = pilot.ownedOpeningCards.includes(card.id);
                  const isElite = card.category === 'elite';
                  const cardPrice = getSkillCardPrice(card, adminConfig);
                  const wpBal = pilot.warPoints ?? 0;
                  const canAffordCard = wpBal >= cardPrice;
                  return (
                    <div
                      key={card.id}
                      className="w-full min-h-[64px] px-3 py-2 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setMobileSheet({ kind: 'wp', cardId: card.id })
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left py-1 active:bg-slate-800/70 rounded cursor-pointer"
                      >
                        <div
                          className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                            isElite
                              ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                              : 'border-purple-400/60 bg-purple-500/15 text-purple-300'
                          }`}
                        >
                          <SkillIcon icon={skill.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-100 truncate">
                            {getSkillName(lang, skill.id)}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {getClassName(lang, card.classId)} ·{' '}
                            {getSkillCategoryLabel(lang, card.category)} · Lv.
                            {skill.unlockLevel}
                          </div>
                        </div>
                      </button>
                      <RowActionButton
                        testId={`shop-card-row-action-${card.id}`}
                        label={isOwned ? t('common.owned') : t('rowAction.buy')}
                        sub={
                          isOwned
                            ? undefined
                            : canAffordCard
                            ? `${cardPrice} WP`
                            : t('rowAction.shortWp', {
                                amount: (cardPrice - wpBal).toLocaleString(),
                              })
                        }
                        tone="wp"
                        blocked={isOwned || !canAffordCard}
                        onClick={() => handleBuyOpeningCard(card.id, skill.id)}
                        onBlockedClick={() =>
                          setMobileSheet({ kind: 'wp', cardId: card.id })
                        }
                      />
                    </div>
                  );
                })}
              </div>

              {/* Desktop Opening Cards Grid (>= md) */}
              <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredOpeningCards.map((card) => {
                  const skill = getSkillById(card.skillId, adminConfig);
                  if (!skill) return null;
                  const isOwned = pilot.ownedOpeningCards.includes(card.id);
                  const cardPrice = getSkillCardPrice(card, adminConfig);
                  const canAfford = (pilot.warPoints ?? 0) >= cardPrice;
                  const isElite = card.category === 'elite';

                  return (
                    <div
                      key={card.id}
                      className={`rounded-lg border p-4 flex flex-col justify-between gap-3 bg-[#0D131D]/95 ${
                        isOwned
                          ? 'border-emerald-500/50'
                          : isElite
                          ? 'border-amber-400/70'
                          : 'border-purple-400/60'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${
                                isElite
                                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                                  : 'border-purple-400/60 bg-purple-500/15 text-purple-300'
                              }`}
                            >
                              <SkillIcon icon={skill.icon} className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold border ${
                                    isElite
                                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-300'
                                      : 'border-purple-400/70 bg-purple-500/15 text-purple-300'
                                  }`}
                                >
                                  {getSkillCategoryLabel(lang, card.category)}
                                </span>
                                <span className="text-slate-400 inline-flex items-center gap-1">
                                  <ClassIcon
                                    classId={card.classId}
                                    className="w-3 h-3 shrink-0"
                                  />
                                  {getClassName(lang, card.classId)} ·{' '}
                                  {t('common.reqLevel', {
                                    level: skill.unlockLevel,
                                  })}
                                </span>
                              </div>
                              <h3 className="font-display text-lg font-bold text-slate-100 leading-tight mt-0.5">
                                {t('shop.openingCardTitle', {
                                  skill: getSkillName(lang, skill.id),
                                })}
                              </h3>
                            </div>
                          </div>

                          <span className="font-mono-nums text-xs font-bold text-amber-400 shrink-0">
                            {getEffectiveSpCost(
                              skill,
                              { level: pilot.gears[card.classId]?.level ?? 1 },
                              adminConfig
                            )}{' '}
                            SP
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">
                          {getSkillDesc(lang, skill.id)}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                        <div className="font-mono-nums text-sm font-bold text-purple-300 flex items-center gap-1">
                          <Award className="w-4 h-4 text-purple-400" />
                          <span>{cardPrice} WP</span>
                        </div>

                        {isOwned ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('skill')}
                            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{t('shop.cardOwnedBadge')}</span>
                          </button>
                        ) : (
                          <button data-tone="buy"
                            type="button"
                            disabled={!canAfford}
                            onClick={() =>
                              handleBuyOpeningCard(card.id, skill.id)
                            }
                            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>
                              {canAfford
                                ? t('shop.buyCardBtn', {
                                    cost: cardPrice,
                                  })
                                : t('shop.insufficientWp', {
                                    cost: cardPrice,
                                  })}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* BUY RANDOMIZED STOCK */}
        {shopSubTab === 'buy' && (
          <>
            {blackMarketOffer && slotFilter === 'all' && classFilter === 'all' && (
              <div
                data-testid="shop-black-market-offer"
                className={`rounded-lg border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#150F1E]/95 ${
                  blackMarketOffer.soldOut
                    ? 'border-slate-800 opacity-60'
                    : 'border-rose-500/60'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-md border border-rose-500/50 bg-rose-500/15 flex items-center justify-center shrink-0">
                    <CatalogIcon
                      row={
                        getCatalogRow(
                          MEDAL_ICON_ID,
                          adminConfig.iconCatalogMods
                        ) ?? null
                      }
                      size="sm"
                      showBadges={false}
                      showArrowBadge={false}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="shop-black-market-badge"
                        className="px-2 py-0.5 rounded border border-rose-500/70 bg-rose-500/20 text-[10px] font-bold uppercase tracking-wider text-rose-200"
                      >
                        {t('shop.blackMarketBadge')}
                      </span>
                      <h2 className="font-display text-lg font-bold text-amber-200 leading-tight truncate">
                        {getMedalName(blackMarketOffer.tier, lang)}
                      </h2>
                      <span className="font-mono-nums text-xs font-semibold text-purple-300">
                        {t('shop.blackMarketWpValue', {
                          wp: blackMarketOffer.wpValue.toLocaleString(),
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {getMedalLore(lang)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="font-mono-nums text-base font-bold text-amber-300">
                    {blackMarketOffer.creditPrice.toLocaleString()}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      CR
                    </span>
                  </div>
                  <button data-tone="buy"
                    type="button"
                    data-testid="shop-black-market-buy-btn"
                    disabled={
                      blackMarketOffer.soldOut ||
                      pilot.credits < blackMarketOffer.creditPrice
                    }
                    onClick={handleBuyBlackMarket}
                    className="h-10 px-4 rounded bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  ><BtnIcon n="buy" gap />
                    {blackMarketOffer.soldOut
                      ? t('shop.soldOut')
                      : pilot.credits >= blackMarketOffer.creditPrice
                      ? t('shop.blackMarketBuyBtn', {
                          price: blackMarketOffer.creditPrice.toLocaleString(),
                        })
                      : t('shop.insufficientCr')}
                  </button>
                </div>
              </div>
            )}
            {filteredStock.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#0D131D]/90 p-10 text-center text-sm text-slate-400">
                {t('shop.noMatch')}
              </div>
            ) : (
              <>
                {/* Mobile Compact List Rows (< md) -> Buy in BottomSheet */}
                <div className="md:hidden divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0D131D]/95 overflow-hidden">
                  {filteredStock.map((item) => {
                    const isSoldOut = Boolean(item.soldOut);
                    const validation = validateEquipOnGear(
                      item,
                      activeGear,
                      pilot.gears
                    );
                    const itemStats = getEffectiveItemStats(item);
                    const statPreview = STAT_KEYS.filter((k) => itemStats[k] > 0)
                      .slice(0, 3)
                      .map((k) => `+${itemStats[k]} ${getStatShort(lang, k)}`)
                      .join(' · ');

                    const canAfford = pilot.credits >= item.price;
                    const buyBlocked =
                      isSoldOut || isInventoryFull || !canAfford;
                    const buySub = isSoldOut
                      ? undefined
                      : isInventoryFull
                      ? t('rowAction.cargoFull')
                      : canAfford
                      ? `${item.price.toLocaleString()} CR`
                      : t('rowAction.shortCr', {
                          amount: (item.price - pilot.credits).toLocaleString(),
                        });

                    return (
                      <div
                        key={item.instanceId}
                        className={`w-full min-h-[68px] px-3 py-2 flex items-center justify-between gap-2.5 ${
                          isSoldOut ? 'opacity-65' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setMobileSheet({ kind: 'buy', itemId: item.instanceId })
                          }
                          className="min-w-0 flex-1 space-y-0.5 text-left py-1 active:bg-slate-800/70 rounded cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <SlotIcon
                              slot={item.slot}
                              className={`w-3.5 h-3.5 shrink-0 ${getSlotAccentClass(
                                item.slot
                              )}`}
                            />
                            <span
                              className={`text-sm font-bold truncate ${
                                RARITY_META[item.rarity].textClass
                              }`}
                            >
                              {getItemInstanceName(lang, item)}
                            </span>
                            {!validation.canEquip &&
                              formatEquipValidationReason(lang, validation) &&
                              !isSoldOut && (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {getSlotShort(lang, item.slot)} · T{item.tier} · Lv.
                            {item.requiredLevel} · {item.rollQuality}%
                          </div>
                          {statPreview && (
                            <div className="text-xs font-mono-nums text-emerald-400 truncate">
                              {statPreview}
                            </div>
                          )}
                        </button>

                        <RowActionButton
                          testId={`shop-item-row-action-${item.instanceId}`}
                          label={
                            isSoldOut
                              ? t('rowAction.soldOut')
                              : t('rowAction.buy')
                          }
                          sub={buySub}
                          tone="primary"
                          blocked={buyBlocked}
                          onClick={() => handleBuy(item)}
                          onBlockedClick={() =>
                            setMobileSheet({ kind: 'buy', itemId: item.instanceId })
                          }
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Multi-Column Card Grid (>= md) */}
                <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredStock.map((item) => {
                    const isSoldOut = Boolean(item.soldOut);
                    const validation = validateEquipOnGear(
                      item,
                      activeGear,
                      pilot.gears
                    );
                    const reasonText = formatEquipValidationReason(
                      lang,
                      validation
                    );
                    const canAfford = pilot.credits >= item.price;
                    const canBuy = !isSoldOut && canAfford && !isInventoryFull;
                    const itemStats = getEffectiveItemStats(item);
                    const currentInSlot =
                      item.slot !== 'module'
                        ? equippedOnActive[item.slot]
                        : null;
                    const curSlotStats = currentInSlot
                      ? getEffectiveItemStats(currentInSlot)
                      : null;
                    const traits = formatItemTraitsList(lang, item);

                    return (
                      <div
                        key={item.instanceId}
                        data-testid={`shop-item-card-${item.instanceId}`}
                        className={`rounded-lg border bg-[#0D131D]/95 p-4 flex flex-col justify-between gap-3 ${
                          isSoldOut
                            ? 'border-slate-800 opacity-60'
                            : RARITY_META[item.rarity].borderClass
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <SlotIcon
                                  slot={item.slot}
                                  className={`w-4 h-4 shrink-0 ${getSlotAccentClass(
                                    item.slot
                                  )}`}
                                />
                                <h2
                                  className={`font-display text-xl font-bold leading-tight truncate ${
                                    RARITY_META[item.rarity].textClass
                                  }`}
                                >
                                  {getItemInstanceName(lang, item)}
                                </h2>
                              </div>
                              <div className="mt-0.5 text-xs text-slate-400">
                                {getSlotLabel(lang, item.slot)} ·{' '}
                                {getRarityLabel(lang, item.rarity)} ·{' '}
                                {t('common.tier', { tier: item.tier })} ·{' '}
                                {t('common.levelShort')}
                                {item.requiredLevel}
                                {' · '}
                                {item.classRestriction
                                  ? t('common.classOnly', {
                                      className: getClassName(
                                        lang,
                                        item.classRestriction
                                      ),
                                    })
                                  : t('common.allClasses')}
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              {isSoldOut && (
                                <span
                                  data-testid="shop-sold-out-badge"
                                  className="px-2 py-0.5 rounded border border-slate-700 bg-slate-800 text-[10px] font-bold text-slate-300"
                                >
                                  {t('shop.soldOut')}
                                </span>
                              )}
                              <span
                                className={`font-mono-nums text-xs font-bold ${
                                  item.rollQuality >= 80
                                    ? 'text-amber-400'
                                    : item.rollQuality >= 50
                                    ? 'text-emerald-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {item.rollQuality}%
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-slate-400 leading-relaxed">
                            {getItemInstanceDesc(lang, item)}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-nums text-emerald-400 font-semibold">
                            {STAT_KEYS.filter((k) => itemStats[k] > 0).map(
                              (key) => (
                                <span key={key}>
                                  +{itemStats[key]} {getStatShort(lang, key)}
                                </span>
                              )
                            )}
                          </div>

                          {traits.length > 0 && (
                            <div className="flex flex-wrap gap-x-2.5 text-[11px] text-amber-300">
                              {traits.map((tr, i) => (
                                <span key={i}>{tr}</span>
                              ))}
                            </div>
                          )}

                          <div className="rounded border border-slate-800/90 bg-[#080C14] px-2.5 py-1.5 text-[11px] space-y-0.5">
                            <div className="text-slate-400">
                              {t('shop.compareVs', {
                                gear: getClassName(lang, activeGear.classId),
                              })}
                            </div>
                            {!curSlotStats ? (
                              <div className="text-emerald-400 font-medium">
                                {t('shop.emptySlotGain')}
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-x-2.5 font-mono-nums">
                                {STAT_KEYS.map((k) => {
                                  const diff = itemStats[k] - curSlotStats[k];
                                  if (diff === 0) return null;
                                  return (
                                    <span
                                      key={k}
                                      className={
                                        diff > 0
                                          ? 'text-emerald-400 font-semibold'
                                          : 'text-red-400 font-semibold'
                                      }
                                    >
                                      {getStatShort(lang, k)}{' '}
                                      {diff > 0 ? `+${diff}` : diff}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {!validation.canEquip && reasonText && (
                            <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-2.5 py-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {t('shop.cannotEquipNow', {
                                  reason: reasonText,
                                })}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-slate-800/90 flex items-center justify-between gap-3">
                          <div className="font-mono-nums text-base font-bold text-slate-100">
                            {item.price.toLocaleString()}{' '}
                            <span className="text-xs font-normal text-slate-400">
                              CR
                            </span>
                          </div>

                          <button data-tone="buy"
                            type="button"
                            data-testid={`shop-buy-btn-${item.instanceId}`}
                            disabled={!canBuy}
                            onClick={() => handleBuy(item)}
                            className="h-10 px-4 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                          ><BtnIcon n="buy" gap />
                            {isSoldOut
                              ? t('shop.soldOut')
                              : isInventoryFull
                              ? t('shop.cargoFullBtn')
                              : canAfford
                              ? t('shop.buyBtn')
                              : t('shop.insufficientCr')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* SELL CARGO (including equipped & locked protection labels + shortcuts) */}
        {shopSubTab === 'sell' && (
          <div className="rounded-lg border border-slate-800/90 bg-[#0D131D]/95 overflow-hidden md:p-4">
            {filteredSellInventory.length === 0 ? (
              <div className="py-10 px-4 text-center text-sm text-slate-400">
                {pilot.inventory.length === 0
                  ? t('shop.sellEmpty')
                  : t('shop.sellEmptyFilter')}
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {filteredSellInventory.map((inst) => {
                  const sellPrice = getSellPrice(inst);
                  const effStats = getEffectiveItemStats(inst);
                  const equippedByGear = getItemEquippedByGear(
                    pilot.gears,
                    inst.instanceId
                  );
                  const isLocked = Boolean(inst.locked);
                  const canSell = equippedByGear === null && !isLocked;

                  return (
                    <div
                      key={inst.instanceId}
                      data-testid={`shop-sell-row-${inst.instanceId}`}
                      className="px-3.5 py-3 md:px-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setMobileSheet({
                              kind: 'sell',
                              itemId: inst.instanceId,
                            })
                          }
                          className="w-full min-w-0 space-y-1 text-left cursor-pointer md:cursor-default"
                        >
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span
                              className={`font-semibold text-sm ${
                                RARITY_META[inst.rarity].textClass
                              }`}
                            >
                              {getItemInstanceName(lang, inst, true)}
                            </span>
                            <span className="text-xs text-slate-400">
                              {getSlotShort(lang, inst.slot)} · T{inst.tier} ·{' '}
                              {inst.rollQuality}%
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 text-xs font-mono-nums text-slate-300">
                            {STAT_KEYS.filter((k) => effStats[k] > 0).map(
                              (k) => (
                                <span key={k}>
                                  +{effStats[k]} {getStatShort(lang, k)}
                                </span>
                              )
                            )}
                          </div>
                        </button>

                        {(equippedByGear !== null || isLocked) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {equippedByGear !== null && (
                              <span
                                data-testid={`shop-sell-equipped-badge-${inst.instanceId}`}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-sky-500/50 bg-sky-500/12 text-[11px] font-semibold text-sky-200"
                              >
                                <ClassIcon
                                  classId={equippedByGear}
                                  colored={false}
                                  className="w-3 h-3 shrink-0"
                                />
                                <span>
                                  {t('shop.equippedOnGear', {
                                    gear: getClassName(lang, equippedByGear),
                                  })}
                                </span>
                                <button data-tone="stop"
                                  type="button"
                                  data-testid={`shop-sell-unequip-${inst.instanceId}`}
                                  onClick={() =>
                                    unequipInstanceEverywhere(inst.instanceId)
                                  }
                                  className="ml-0.5 px-1.5 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 font-bold cursor-pointer"
                                ><BtnIcon n="remove" gap />
                                  {t('shop.unequipShortcut')}
                                </button>
                              </span>
                            )}
                            {isLocked && (
                              <span
                                data-testid={`shop-sell-locked-badge-${inst.instanceId}`}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-amber-500/50 bg-amber-500/12 text-[11px] font-semibold text-amber-200"
                              >
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>{t('shop.lockedProtectBadge')}</span>
                                <button data-tone="grow"
                                  type="button"
                                  data-testid={`shop-sell-unlock-${inst.instanceId}`}
                                  onClick={() => toggleItemLock(inst.instanceId)}
                                  className="ml-0.5 px-1.5 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>{t('shop.unlockShortcut')}</span>
                                </button>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                        <div className="text-right font-mono-nums">
                          <div className="text-sm font-bold text-amber-400">
                            +{sellPrice.toLocaleString()} CR
                          </div>
                          <div className="hidden sm:block text-[11px] text-slate-500">
                            {t('shop.sellRatioNote', {
                              price: inst.price.toLocaleString(),
                            })}
                          </div>
                        </div>

                        <button data-tone="sell"
                          type="button"
                          data-testid={`shop-sell-btn-${inst.instanceId}`}
                          disabled={!canSell}
                          title={
                            equippedByGear !== null
                              ? t('inv.sellDisabledEquipped')
                              : isLocked
                              ? t('inv.sellDisabledLocked')
                              : undefined
                          }
                          onClick={() => handleSell(inst)}
                          className="min-h-[44px] md:min-h-0 md:h-10 px-4 rounded-lg md:rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-100 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                        ><BtnIcon n="sell" gap />
                          {t('shop.sellBtn')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet for Shop Buy / Sell / WP Card / WP Offer */}
      <div className="md:hidden">
        <BottomSheet
          open={
            Boolean(mobileSheet) &&
            (mobileSheet?.kind !== 'sell' || Boolean(activeSellItem))
          }
          onClose={() => setMobileSheet(null)}
          title={
            mobileSheet?.kind === 'buy' && activeBuyItem
              ? getItemInstanceName(lang, activeBuyItem, true)
              : mobileSheet?.kind === 'sell' && activeSellItem
              ? getItemInstanceName(lang, activeSellItem, true)
              : activeWpOffer
              ? getWpOfferText(lang, t, activeWpOffer, mysteryBoxesCfg).name
              : activeWpCard
              ? getSkillName(lang, activeWpCard.skillId)
              : ''
          }
          subtitle={
            mobileSheet?.kind === 'buy' && activeBuyItem
              ? `${getSlotLabel(lang, activeBuyItem.slot)} · ${getRarityLabel(
                  lang,
                  activeBuyItem.rarity
                )} · ${t('common.tier', { tier: activeBuyItem.tier })}`
              : mobileSheet?.kind === 'sell' && activeSellItem
              ? `${getSlotLabel(lang, activeSellItem.slot)} · ${getRarityLabel(
                  lang,
                  activeSellItem.rarity
                )} · ${t('common.tier', { tier: activeSellItem.tier })}`
              : activeWpOffer
              ? activeWpOffer.slot
                ? getSlotLabel(lang, activeWpOffer.slot)
                : t('inv.tabConsumables')
              : activeWpCard
              ? `${getClassName(lang, activeWpCard.classId)} · ${getSkillCategoryLabel(
                  lang,
                  activeWpCard.category
                )}`
              : undefined
          }
        >
          {mobileSheet?.kind === 'buy' &&
            activeBuyItem &&
            (() => {
              const item = activeBuyItem;
              const isSoldOut = Boolean(item.soldOut);
              const validation = validateEquipOnGear(
                item,
                activeGear,
                pilot.gears
              );
              const reasonText = formatEquipValidationReason(lang, validation);
              const canAfford = pilot.credits >= item.price;
              const canBuy = !isSoldOut && canAfford && !isInventoryFull;
              const itemStats = getEffectiveItemStats(item);
              const currentInSlot =
                item.slot !== 'module' ? equippedOnActive[item.slot] : null;
              const curSlotStats = currentInSlot
                ? getEffectiveItemStats(currentInSlot)
                : null;
              const traits = formatItemTraitsList(lang, item);

              return (
                <div className="space-y-3.5">
                  {isSoldOut && (
                    <div className="inline-flex px-2.5 py-1 rounded border border-slate-700 bg-slate-800 text-xs font-bold text-slate-300">
                      {t('shop.soldOut')}
                    </div>
                  )}

                  <p className="text-sm text-slate-300 leading-relaxed">
                    {getItemInstanceDesc(lang, item)}
                  </p>

                  <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 space-y-2">
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-mono-nums text-emerald-400 font-semibold">
                      {STAT_KEYS.filter((k) => itemStats[k] > 0).map((key) => (
                        <span key={key}>
                          +{itemStats[key]} {getStatShort(lang, key)}
                        </span>
                      ))}
                    </div>
                    {traits.length > 0 && (
                      <div className="flex flex-wrap gap-x-2.5 text-xs text-amber-300 pt-1.5 border-t border-slate-800">
                        {traits.map((tr, i) => (
                          <span key={i}>{tr}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 text-xs space-y-1">
                    <div className="text-slate-400">
                      {t('shop.compareVs', {
                        gear: getClassName(lang, activeGear.classId),
                      })}
                    </div>
                    {!curSlotStats ? (
                      <div className="text-emerald-400 font-medium">
                        {t('shop.emptySlotGain')}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-x-3 font-mono-nums text-sm">
                        {STAT_KEYS.map((k) => {
                          const diff = itemStats[k] - curSlotStats[k];
                          if (diff === 0) return null;
                          return (
                            <span
                              key={k}
                              className={
                                diff > 0
                                  ? 'text-emerald-400 font-semibold'
                                  : 'text-red-400 font-semibold'
                              }
                            >
                              {getStatShort(lang, k)}{' '}
                              {diff > 0 ? `+${diff}` : diff}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {!validation.canEquip && reasonText && (
                    <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {t('shop.cannotEquipNow', { reason: reasonText })}
                      </span>
                    </div>
                  )}

                  {isInventoryFull && !isSoldOut && (
                    <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {t('shop.cargoFullTag', {
                          count: pilot.inventory.length,
                          max: boxCap,
                        })}
                      </span>
                    </div>
                  )}

                  <button data-tone="buy"
                    type="button"
                    disabled={!canBuy}
                    onClick={() => handleBuy(item)}
                    className="w-full min-h-[48px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-sm cursor-pointer"
                  ><BtnIcon n="buy" gap />
                    {isSoldOut
                      ? t('shop.soldOut')
                      : isInventoryFull
                      ? t('shop.cargoFullBtn')
                      : canAfford
                      ? `${t('shop.buyBtn')} (${item.price.toLocaleString()} CR)`
                      : `${t('shop.insufficientCr')} (${item.price.toLocaleString()} CR)`}
                  </button>
                </div>
              );
            })()}

          {mobileSheet?.kind === 'sell' &&
            activeSellItem &&
            (() => {
              const inst = activeSellItem;
              const sellPrice = getSellPrice(inst);
              const effStats = getEffectiveItemStats(inst);
              const equippedByGear = getItemEquippedByGear(
                pilot.gears,
                inst.instanceId
              );
              const isLocked = Boolean(inst.locked);
              const canSell = equippedByGear === null && !isLocked;

              return (
                <div className="space-y-4">
                  <p className="text-sm text-slate-300">
                    {getItemInstanceDesc(lang, inst)}
                  </p>
                  <div className="rounded-lg border border-slate-800 bg-[#080C14] p-3 flex flex-wrap gap-x-3 gap-y-1 text-sm font-mono-nums text-slate-100">
                    {STAT_KEYS.filter((k) => effStats[k] > 0).map((k) => (
                      <span key={k}>
                        +{effStats[k]} {getStatShort(lang, k)}
                      </span>
                    ))}
                  </div>
                  {(equippedByGear !== null || isLocked) && (
                    <div className="space-y-2">
                      {equippedByGear !== null && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
                          <span className="font-semibold">
                            {t('shop.equippedOnGear', {
                              gear: getClassName(lang, equippedByGear),
                            })}
                          </span>
                          <button data-tone="stop"
                            type="button"
                            onClick={() =>
                              unequipInstanceEverywhere(inst.instanceId)
                            }
                            className="min-h-[36px] px-3 rounded bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 font-bold cursor-pointer"
                          ><BtnIcon n="remove" gap />
                            {t('shop.unequipShortcut')}
                          </button>
                        </div>
                      )}
                      {isLocked && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                          <span className="font-semibold inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5" />
                            {t('shop.lockedProtectBadge')}
                          </span>
                          <button data-tone="grow"
                            type="button"
                            onClick={() => toggleItemLock(inst.instanceId)}
                            className="min-h-[36px] px-3 rounded bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 font-bold cursor-pointer"
                          ><BtnIcon n="upgrade" gap />
                            {t('shop.unlockShortcut')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <button data-tone="stop"
                    type="button"
                    disabled={!canSell}
                    onClick={() => handleSell(inst)}
                    className="w-full min-h-[48px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-sm cursor-pointer"
                  ><BtnIcon n="remove" gap />
                    {equippedByGear !== null
                      ? t('inv.sellDisabledEquipped')
                      : isLocked
                      ? t('inv.sellDisabledLocked')
                      : `${t('shop.sellBtn')} (+${sellPrice.toLocaleString()} CR)`}
                  </button>
                </div>
              );
            })()}

          {mobileSheet?.kind === 'wpOffer' &&
            activeWpOffer &&
            (() => {
              const offer = activeWpOffer;
              const { desc, avgValueWp } = getWpOfferText(
                lang,
                t,
                offer,
                mysteryBoxesCfg
              );
              const isSoldOut = Boolean(offer.soldOut);
              const canAffordWp = (pilot.warPoints ?? 0) >= offer.wpCost;
              return (
                <div className="space-y-4">
                  {isSoldOut && (
                    <div className="inline-flex px-2.5 py-1 rounded border border-slate-700 bg-slate-800 text-xs font-bold text-slate-300">
                      {t('shop.soldOut')}
                    </div>
                  )}
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {desc}
                  </p>
                  {offer.kind === 'mystery_box' && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-nums">
                      <span className="text-slate-300">
                        {t('shop.wp.boxStock', {
                          stock: Math.max(0, offer.stock ?? 0),
                        })}
                      </span>
                      {showAdditionalInfo && typeof avgValueWp === 'number' && (
                        <span className="text-amber-300">
                          {t('shop.wp.boxAvgValue', {
                            val: avgValueWp.toLocaleString(
                              lang === 'vi' ? 'vi-VN' : 'en-US'
                            ),
                          })}
                        </span>
                      )}
                    </div>
                  )}
                  <button data-tone="buy"
                    type="button"
                    disabled={isSoldOut || !canAffordWp}
                    onClick={() => handleBuyWpOffer(offer)}
                    className="w-full min-h-[48px] px-4 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-sm cursor-pointer"
                  ><BtnIcon n="buy" gap />
                    {isSoldOut
                      ? t('shop.soldOut')
                      : canAffordWp
                      ? t('shop.buyOfferBtn', { cost: offer.wpCost })
                      : t('shop.insufficientWp', { cost: offer.wpCost })}
                  </button>
                </div>
              );
            })()}

          {mobileSheet?.kind === 'wp' &&
            activeWpCard &&
            (() => {
              const skill = getSkillById(activeWpCard.skillId);
              if (!skill) return null;
              const isOwned = pilot.ownedOpeningCards.includes(activeWpCard.id);
              const cardPrice = getSkillCardPrice(activeWpCard, adminConfig);
              const canAfford = (pilot.warPoints ?? 0) >= cardPrice;
              return (
                <div className="space-y-4">
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {getSkillDesc(lang, skill.id)}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono-nums">
                    <span>
                      {t('common.reqLevel', { level: skill.unlockLevel })}
                    </span>
                    <span className="text-amber-400 font-bold">
                      {getEffectiveSpCost(
                        skill,
                        {
                          level:
                            pilot.gears[activeWpCard.classId]?.level ?? 1,
                        },
                        adminConfig
                      )}{' '}
                      SP
                    </span>
                  </div>
                  {isOwned ? (
                    <button data-tone="grow"
                      type="button"
                      onClick={() => {
                        setMobileSheet(null);
                        setActiveTab('skill');
                      }}
                      className="w-full min-h-[48px] px-4 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-bold text-sm cursor-pointer"
                    ><BtnIcon n="upgrade" gap />
                      {t('shop.goToSkillTab')}
                    </button>
                  ) : (
                    <button data-tone="buy"
                      type="button"
                      disabled={!canAfford}
                      onClick={() =>
                        handleBuyOpeningCard(activeWpCard.id, skill.id)
                      }
                      className="w-full min-h-[48px] px-4 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-sm cursor-pointer"
                    ><BtnIcon n="buy" gap />
                      {canAfford
                        ? t('shop.buyCardBtn', {
                            cost: cardPrice,
                          })
                        : t('shop.insufficientWp', {
                            cost: cardPrice,
                          })}
                    </button>
                  )}
                </div>
              );
            })()}
        </BottomSheet>

        {/* Premium Zone Purchase Confirm Dialog (LEVEL-FLOOR-3b ITEM 4) */}
        <BottomSheet
          open={premiumConfirmOpen && premiumStockView.present}
          onClose={() => setPremiumConfirmOpen(false)}
          testId="shop-wp-premium-confirm-dialog"
          zIndexClass="z-[70]"
          title={t('rookieBoost.premiumConfirmTitle')}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button data-tone="quiet"
                type="button"
                data-testid="shop-wp-premium-confirm-cancel"
                onClick={() => setPremiumConfirmOpen(false)}
                className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('rookieBoost.btnCancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="shop-wp-premium-confirm-ok"
                onClick={handleConfirmBuyPremiumRookie}
                className="min-h-[44px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('rookieBoost.btnConfirm')}
              </button>
            </div>
          }
        >
          <p
            data-testid="shop-wp-premium-confirm-body"
            className="text-sm text-slate-200 leading-relaxed break-words"
          >
            {t('rookieBoost.premiumConfirmBody', {
              wp: formatThousands(premiumStockView.priceWp),
              cr: formatThousands(premiumStockView.priceCr),
            })}
          </p>
        </BottomSheet>

        <BottomSheet
          open={pendingBoxOffer !== null}
          onClose={() => setPendingBoxOffer(null)}
          title={t('shop.wp.boxBuyConfirmTitle')}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button data-tone="quiet"
                type="button"
                data-testid="shop-wp-box-confirm-cancel"
                onClick={() => setPendingBoxOffer(null)}
                className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('rookieBoost.btnCancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="shop-wp-box-confirm-ok"
                onClick={() => {
                  if (pendingBoxOffer) executeBuyWpOffer(pendingBoxOffer);
                }}
                className="min-h-[44px] px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('rookieBoost.btnConfirm')}
              </button>
            </div>
          }
        >
          {pendingBoxOffer && (
            <p className="text-sm text-slate-200 leading-relaxed break-words">
              {t('shop.wp.boxBuyConfirmBody', {
                name: getWpOfferText(lang, t, pendingBoxOffer, mysteryBoxesCfg)
                  .name,
                cost: pendingBoxOffer.wpCost.toLocaleString(
                  lang === 'vi' ? 'vi-VN' : 'en-US'
                ),
              })}
            </p>
          )}
        </BottomSheet>

        {/* Phone Shop Filter BottomSheet (< md) */}
        <BottomSheet
          open={filterSheetOpen && (shopSubTab === 'buy' || shopSubTab === 'sell')}
          onClose={() => setFilterSheetOpen(false)}
          title={t('shop.filterSheetTitle')}
          testId="shop-filter-sheet"
          footer={
            <button data-tone="ok"
              type="button"
              data-testid="shop-filter-done-btn"
              onClick={() => setFilterSheetOpen(false)}
              className="w-full min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            ><BtnIcon n="ok" gap />
              {t('shop.filterDone')}
            </button>
          }
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t('shop.filterSlotGroup')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button data-tone="see"
                  type="button"
                  data-testid="shop-filter-slot-all"
                  onClick={() => setSlotFilter('all')}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    slotFilter === 'all'
                      ? 'bg-slate-800 border-amber-400/80 text-slate-50'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300'
                  }`}
                >
                  <SlotIcon slot="all" className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('shop.allSlots')}</span>
                </button>
                {ITEM_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    data-testid={`shop-filter-slot-${slot}`}
                    onClick={() => setSlotFilter(slot)}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      slotFilter === slot
                        ? 'bg-slate-800 border-amber-400/80 text-slate-50'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300'
                    }`}
                  >
                    <SlotIcon slot={slot} className="w-3.5 h-3.5 shrink-0" />
                    <span>{getSlotShort(lang, slot)}</span>
                  </button>
                ))}
              </div>
            </div>

            {shopSubTab === 'buy' && (
              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {t('shop.filterClassGroup')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {
                        id: 'all',
                        label: t('common.allClasses'),
                        icon: <ClassIcon classId="all" className="w-3.5 h-3.5 shrink-0" />,
                      },
                      {
                        id: 'usable',
                        label: t('shop.usableNow', {
                          class: getClassName(lang, activeGear.classId),
                          level: activeGear.level,
                        }),
                        icon: (
                          <ClassIcon
                            classId={activeGear.classId}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      },
                      {
                        id: 'universal',
                        label: t('shop.universal'),
                        icon: (
                          <ClassIcon
                            classId="general"
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      },
                      ...MECH_CLASS_LIST.map((c) => ({
                        id: c.id as ClassFilter,
                        label: getClassName(lang, c.id),
                        icon: (
                          <ClassIcon
                            classId={c.id}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                        ),
                      })),
                    ] as Array<{
                      id: ClassFilter;
                      label: string;
                      icon: ReactNode;
                    }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`shop-filter-class-${opt.id}`}
                      onClick={() => setClassFilter(opt.id)}
                      className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        classFilter === opt.id
                          ? 'bg-slate-800 border-sky-400/80 text-slate-50'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </BottomSheet>
      </div>
    </div>
  );
}
