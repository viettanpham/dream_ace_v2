import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  BUFF_CARD_ICON_IDS,
  BUFF_CARD_LIST,
  getBuffCardPercent,
  parseBuffCardId,
  resolveBuffCardsConfig,
  sanitizePilotActiveBuffs,
  sanitizePilotBuffCards,
} from '../../data/buffCards';
import { getMaxLevel } from '../../data/balance';
import { getCatalogRow } from '../../data/iconCatalog';
import { getAllVouchers } from '../../data/vouchers';
import {
  applyExpCardBatchToGear,
  applySingleExpCardToGear,
  type CardTierNumber,
  getCardTier,
  sanitizeCardTiersConfig,
} from '../../engine/cardTiers';
import {
  getMedalName,
  getMedalWpValue,
  MEDAL_ICON_ID,
  MEDAL_IDS,
  parseMedalId,
  sanitizePilotMedals,
} from '../../engine/medals';
import { MECH_CLASS_LIST } from '../../data/classes';
import {
  previewRookieBoost,
  ROOKIE_BOOST_CARD_ID,
} from '../../engine/rookieBoost';
import {
  getCardDef,
  getCardName,
  sanitizeOwnedCards,
} from '../../engine/starterEvent';
import {
  getBuffCardKindLabel,
  getBuffCardName,
  getClassName,
  useI18n,
} from '../../i18n';
import { isBattleActive, useGameStore } from '../../store/useGameStore';
import type { BuffCardKind, MechClassId } from '../../types/game';
import { useAutoVoucherPref } from '../../utils/voucherAutoPrefs';
import { BottomSheet } from '../BottomSheet';
import { CatalogIcon } from '../CatalogIcon';
import {
  getRookieBoostReasonText,
  RookieBoostDialog,
} from './RookieBoostDialog';

export const BAG_GROUPS_STORAGE_KEY = 'dreamAce.bagGroups.v1';

export type BagGroupKey = 'cards' | 'vouchers' | 'buffCards' | 'medals';

export type BagGroupsCollapsedState = Record<BagGroupKey, boolean>;

const DEFAULT_BAG_GROUPS_COLLAPSED: BagGroupsCollapsedState = {
  cards: false,
  vouchers: false,
  buffCards: false,
  medals: false,
};

export function readBagGroupsPrefs(): BagGroupsCollapsedState {
  if (typeof window === 'undefined') return { ...DEFAULT_BAG_GROUPS_COLLAPSED };
  try {
    const raw = window.localStorage.getItem(BAG_GROUPS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BAG_GROUPS_COLLAPSED };
    const parsed = JSON.parse(raw) as Partial<Record<BagGroupKey, unknown>>;
    return {
      cards: parsed.cards === true,
      vouchers: parsed.vouchers === true,
      buffCards: parsed.buffCards === true,
      medals: parsed.medals === true,
    };
  } catch {
    return { ...DEFAULT_BAG_GROUPS_COLLAPSED };
  }
}

function writeBagGroupsPrefs(state: BagGroupsCollapsedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BAG_GROUPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage failures
  }
}

export function CardVoucherPanel() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const autoRepeatActive = useGameStore((s) =>
    Boolean(s.autoRepeatSession?.active)
  );
  const redeemCard = useGameStore((s) => s.redeemCard);
  const useBuffCard = useGameStore((s) => s.useBuffCard);
  const redeemMedal = useGameStore((s) => s.redeemMedal);
  const [autoVoucherEnabled, setAutoVoucherEnabled] = useAutoVoucherPref();

  const [collapsedGroups, setCollapsedGroups] =
    useState<BagGroupsCollapsedState>(() => readBagGroupsPrefs());

  const [cardResultText, setCardResultText] = useState<string | null>(null);
  const [cardResultIsError, setCardResultIsError] = useState(false);
  const [buffResultText, setBuffResultText] = useState<string | null>(null);
  const [buffResultIsError, setBuffResultIsError] = useState(false);
  const [medalResultText, setMedalResultText] = useState<string | null>(null);
  const [medalResultIsError, setMedalResultIsError] = useState(false);

  const [pendingBuffReplace, setPendingBuffReplace] = useState<{
    cardId: string;
    kind: BuffCardKind;
    previousTier: number;
    nextTier: number;
  } | null>(null);
  const [pendingCardWasteConfirm, setPendingCardWasteConfirm] = useState<{
    cardId: string;
    qty: number;
    appliedExp: number;
    totalCardExp: number;
    wastedExp: number;
    levelsGained: number;
  } | null>(null);
  const [rookiePickerOpen, setRookiePickerOpen] = useState(false);
  const [rookieConfirmGearId, setRookieConfirmGearId] =
    useState<MechClassId | null>(null);

  const transferLocked =
    isBattleActive({ screen, battle }) || autoRepeatActive;

  const updateCollapsed = (
    updater: (prev: BagGroupsCollapsedState) => BagGroupsCollapsedState
  ) => {
    setCollapsedGroups((prev) => {
      const next = updater(prev);
      writeBagGroupsPrefs(next);
      return next;
    });
  };

  const toggleGroup = (key: BagGroupKey) => {
    updateCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allCollapsed =
    collapsedGroups.cards &&
    collapsedGroups.vouchers &&
    collapsedGroups.buffCards &&
    collapsedGroups.medals;

  const handleToggleAll = () => {
    const nextCollapsed = !allCollapsed;
    updateCollapsed(() => ({
      cards: nextCollapsed,
      vouchers: nextCollapsed,
      buffCards: nextCollapsed,
      medals: nextCollapsed,
    }));
  };

  const ownedVoucherRows = useMemo(() => {
    const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
    const ownedMap = pilot.vouchers ?? {};
    const all = getAllVouchers(adminConfig);
    return all
      .map((def) => {
        const qty = Math.max(0, Math.floor(Number(ownedMap[def.id]) || 0));
        if (qty <= 0) return null;
        const valFmt = def.value.toLocaleString(numberLocale);
        const name =
          def.kind === 'credit'
            ? t('shop.voucherNameCredit', { value: valFmt })
            : t('shop.voucherNameExp', { value: valFmt });
        return { def, name, qty };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [pilot.vouchers, adminConfig, lang, t]);

  const totalOwnedVouchers = useMemo(
    () => ownedVoucherRows.reduce((s, r) => s + r.qty, 0),
    [ownedVoucherRows]
  );

  const ownedCardRows = useMemo(() => {
    const clean = sanitizeOwnedCards(pilot.cards);
    return Object.entries(clean)
      .map(([id, qty]) => {
        const def = getCardDef(id);
        if (!def || qty <= 0) return null;
        return {
          def,
          name: getCardName(def.id, lang),
          tier: getCardTier(def.kind, def.value, adminConfig),
          qty,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => {
        if (a.def.kind !== b.def.kind) {
          const order = { credit: 0, exp: 1, wp: 2 } as const;
          return (order[a.def.kind] ?? 9) - (order[b.def.kind] ?? 9);
        }
        return a.def.value - b.def.value;
      });
  }, [pilot.cards, lang, adminConfig]);

  const rookieBoostQty = useMemo(() => {
    const clean = sanitizeOwnedCards(pilot.cards);
    return Math.max(0, Math.floor(clean[ROOKIE_BOOST_CARD_ID] ?? 0));
  }, [pilot.cards]);

  const ownedGearsForRookieBoost = useMemo(
    () =>
      MECH_CLASS_LIST.filter((cls) => pilot.gears[cls.id]?.owned).map((cls) => ({
        classId: cls.id,
        name: getClassName(lang, cls.id),
        level: pilot.gears[cls.id].level,
        preview: previewRookieBoost(pilot, adminConfig, undefined, cls.id),
      })),
    [pilot, adminConfig, lang]
  );

  const hasAnyCards = rookieBoostQty > 0 || ownedCardRows.length > 0;

  const totalOwnedCards = useMemo(
    () => ownedCardRows.reduce((s, r) => s + r.qty, 0) + rookieBoostQty,
    [ownedCardRows, rookieBoostQty]
  );

  const buffCardsCfg = useMemo(
    () => resolveBuffCardsConfig(adminConfig),
    [adminConfig]
  );

  const ownedBuffCardRows = useMemo(() => {
    const clean = sanitizePilotBuffCards(pilot.buffCards);
    return BUFF_CARD_LIST.map((def) => {
      const qty = clean[def.id] ?? 0;
      if (qty <= 0) return null;
      return {
        def,
        qty,
        name: getBuffCardName(lang, def.kind, def.tier),
        pct: getBuffCardPercent(def.kind, def.tier, buffCardsCfg),
      };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
  }, [pilot.buffCards, lang, buffCardsCfg]);

  const totalOwnedBuffCards = useMemo(
    () => ownedBuffCardRows.reduce((s, r) => s + r.qty, 0),
    [ownedBuffCardRows]
  );

  const ownedMedalRows = useMemo(() => {
    const clean = sanitizePilotMedals(pilot.medals);
    return MEDAL_IDS.map((id) => {
      const qty = clean[id] ?? 0;
      const parsed = parseMedalId(id);
      if (!parsed || qty <= 0) return null;
      return {
        id,
        tier: parsed.tier,
        name: getMedalName(parsed.tier, lang),
        wp: getMedalWpValue(parsed.tier, adminConfig),
        qty,
      };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
  }, [pilot.medals, lang, adminConfig]);

  const totalOwnedMedals = useMemo(
    () => ownedMedalRows.reduce((s, r) => s + r.qty, 0),
    [ownedMedalRows]
  );

  const activeBuffRows = useMemo(() => {
    const sanitized = sanitizePilotActiveBuffs(
      pilot.activeBuffs,
      pilot.activeExpBoostBattles
    );
    return (
      Object.entries(sanitized) as [
        BuffCardKind,
        { tier: number; battles: number },
      ][]
    ).map(([kind, entry]) => ({
      kind,
      tier: entry.tier,
      battles: entry.battles,
      pct: getBuffCardPercent(kind, entry.tier, buffCardsCfg),
      label: getBuffCardKindLabel(lang, kind),
      iconId: BUFF_CARD_ICON_IDS[kind],
    }));
  }, [pilot.activeBuffs, pilot.activeExpBoostBattles, buffCardsCfg, lang]);

  const handleUseBuffCard = (cardId: string, confirmReplace = false) => {
    const res = useBuffCard(cardId, { confirmReplace });
    if (!res.ok) {
      if (res.reason === 'confirm_replace' && res.kind !== undefined) {
        setPendingBuffReplace({
          cardId,
          kind: res.kind,
          previousTier: res.previousTier ?? 0,
          nextTier: res.nextTier ?? 1,
        });
        return;
      }
      setBuffResultIsError(true);
      if (res.reason === 'busy') {
        setBuffResultText(t('warehouse.buffBusy'));
      } else if (res.reason === 'max_stack') {
        setBuffResultText(
          t('warehouse.buffMaxStack', {
            max: res.maxStackBattles ?? buffCardsCfg.maxStackBattles,
          })
        );
      }
      return;
    }

    setPendingBuffReplace(null);
    setBuffResultIsError(false);
    const parsed = parseBuffCardId(cardId);
    const cardName = parsed
      ? getBuffCardName(lang, parsed.kind, parsed.tier)
      : cardId;
    setBuffResultText(
      t('warehouse.buffUsedMsg', {
        name: cardName,
        battles: res.battles ?? buffCardsCfg.battlesPerCard,
      })
    );
  };

  const handleRedeemMedal = (medalId: string, qty: number) => {
    const res = redeemMedal(medalId, qty);
    const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
    if (!res.ok) {
      setMedalResultIsError(true);
      if (res.reason === 'busy') {
        setMedalResultText(t('warehouse.medalBusy'));
      }
      return;
    }
    setMedalResultIsError(false);
    const tier = (res.tier ?? 1) as CardTierNumber;
    setMedalResultText(
      t('warehouse.medalUsedMsg', {
        wp: (res.wpGained ?? 0).toLocaleString(numberLocale),
        qty: res.qtyUsed ?? 1,
        name: getMedalName(tier, lang),
      })
    );
  };

  const activeGearForCards = pilot.gears[pilot.activeGearId];

  const handleRedeemCard = (cardId: string, qty: number) => {
    setPendingCardWasteConfirm(null);
    const res = redeemCard(cardId, qty);
    const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
    if (!res.ok) {
      setCardResultIsError(true);
      if (res.reason === 'busy') {
        setCardResultText(t('warehouse.cardBusy'));
      } else if (res.reason === 'max_level') {
        const gearName = getClassName(
          lang,
          res.gearId ?? pilot.activeGearId
        );
        setCardResultText(
          t('warehouse.cardMaxLevel', {
            gear: gearName,
            level: res.newLevel ?? activeGearForCards.level,
          })
        );
      }
      return;
    }

    setCardResultIsError(false);
    if (res.kind === 'credit') {
      setCardResultText(
        t('warehouse.cardUsedCredit', {
          value: (res.credit ?? 0).toLocaleString(numberLocale),
        })
      );
    } else if (res.kind === 'wp') {
      setCardResultText(
        t('gear.warCard.usedResult', {
          wp: (res.wp ?? 0).toLocaleString(numberLocale),
        })
      );
    } else if (res.kind === 'exp') {
      const gearName = getClassName(lang, res.gearId ?? pilot.activeGearId);
      const applied = res.appliedExp ?? res.exp ?? 0;
      const wasted = res.wastedExp ?? 0;
      const valStr = applied.toLocaleString(numberLocale);
      const wastedStr = wasted.toLocaleString(numberLocale);
      if ((res.levelsGained ?? 0) > 0) {
        setCardResultText(
          wasted > 0
            ? t('warehouse.cardUsedExpLevelUpWasted', {
                value: valStr,
                gear: gearName,
                level: res.newLevel ?? activeGearForCards.level,
                wasted: wastedStr,
              })
            : t('warehouse.cardUsedExpLevelUp', {
                value: valStr,
                gear: gearName,
                level: res.newLevel ?? activeGearForCards.level,
              })
        );
      } else {
        setCardResultText(
          wasted > 0
            ? t('warehouse.cardUsedExpWasted', {
                value: valStr,
                gear: gearName,
                wasted: wastedStr,
              })
            : t('warehouse.cardUsedExp', {
                value: valStr,
                gear: gearName,
              })
        );
      }
    }
  };

  const handleRequestRedeemCard = (
    cardId: string,
    qty: number,
    isUseAll = false
  ) => {
    const def = getCardDef(cardId);
    if (
      !def ||
      def.kind === 'credit' ||
      def.kind === 'wp' ||
      transferLocked ||
      !activeGearForCards ||
      !activeGearForCards.owned ||
      activeGearForCards.level >= getMaxLevel()
    ) {
      handleRedeemCard(cardId, qty);
      return;
    }

    if (!isUseAll) {
      const preview = applySingleExpCardToGear(
        activeGearForCards,
        def.value,
        adminConfig
      );
      const previewWastePct = sanitizeCardTiersConfig(
        adminConfig?.cardTiers
      ).previewWastePct;
      if (
        preview.cardExp > 0 &&
        preview.wastedExp / preview.cardExp >= previewWastePct / 100
      ) {
        setPendingCardWasteConfirm({
          cardId: def.id,
          qty: 1,
          appliedExp: preview.appliedExp,
          totalCardExp: preview.cardExp,
          wastedExp: preview.wastedExp,
          levelsGained: preview.levelsGained,
        });
        return;
      }
      handleRedeemCard(def.id, 1);
      return;
    }

    const batchPreview = applyExpCardBatchToGear(
      activeGearForCards,
      def.value,
      qty,
      adminConfig
    );
    if (batchPreview.cardsUsed <= 0) {
      handleRedeemCard(def.id, qty);
      return;
    }
    if (batchPreview.wastedExp > 0) {
      setPendingCardWasteConfirm({
        cardId: def.id,
        qty: batchPreview.cardsUsed,
        appliedExp: batchPreview.appliedExp,
        totalCardExp: batchPreview.cardExp,
        wastedExp: batchPreview.wastedExp,
        levelsGained: batchPreview.levelsGained,
      });
      return;
    }
    handleRedeemCard(def.id, batchPreview.cardsUsed);
  };

  const numberLocale = lang === 'vi' ? 'vi-VN' : 'en-US';

  return (
    <div className="space-y-2.5 min-w-0 w-full">
      <div className="flex items-center justify-end min-w-0">
        <button
          type="button"
          data-testid="bag-groups-toggle-all"
          aria-expanded={!allCollapsed}
          onClick={handleToggleAll}
          className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          {allCollapsed ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{allCollapsed ? t('bag.expandAll') : t('bag.collapseAll')}</span>
        </button>
      </div>

      {/* Cards ("Thẻ") + Vouchers + Buff Cards ("Thẻ buff") + Medals ("Huân chương") */}
      <div className="flex flex-col gap-3 min-w-0 w-full">
        {/* Cards Section ("Thẻ") */}
        <section
          data-testid="warehouse-card-section"
          className={`rounded-lg border border-amber-500/30 bg-[#0B111C]/90 px-3 min-w-0 w-full ${
            hasAnyCards || cardResultText ? 'py-3 space-y-2.5' : 'py-2'
          }`}
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 min-w-0 ${
              !collapsedGroups.cards && (hasAnyCards || cardResultText)
                ? 'pb-1.5 border-b border-slate-800/80'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <button
                type="button"
                data-testid="bag-group-toggle-cards"
                aria-expanded={!collapsedGroups.cards}
                onClick={() => toggleGroup('cards')}
                className="text-xs md:text-sm font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer text-left hover:text-amber-200 transition-colors min-w-0"
              >
                <CreditCard
                  className="w-4 h-4 text-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {t('warehouse.cardSectionTitle', { count: totalOwnedCards })}
                </span>
                {collapsedGroups.cards ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
              </button>
              {!hasAnyCards && (
                <span
                  data-testid="warehouse-card-empty"
                  className="text-xs text-slate-500 whitespace-normal break-words min-w-0"
                >
                  — {t('warehouse.cardEmpty')}
                </span>
              )}
            </div>
            {ownedCardRows.length > 0 && (
              <span className="text-[11px] text-slate-400 whitespace-normal break-words min-w-0">
                {t('warehouse.cardTargetHint', {
                  gear: getClassName(lang, pilot.activeGearId),
                  level: activeGearForCards?.level ?? 1,
                })}
              </span>
            )}
          </div>

          {!collapsedGroups.cards && (
            <div
              data-testid="bag-group-body-cards"
              className={
                hasAnyCards || cardResultText ? 'space-y-2.5 min-w-0' : 'hidden'
              }
            >
              {hasAnyCards && (
                <div className="space-y-2 min-w-0">
                  {rookieBoostQty > 0 && (
                    <div
                      data-testid={`warehouse-card-row-${ROOKIE_BOOST_CARD_ID}`}
                      className="rounded-lg border-2 border-amber-400/75 bg-gradient-to-r from-amber-950/45 via-[#181207]/90 to-slate-950/85 px-3 py-2.5 flex flex-col gap-2 text-xs min-w-0 shadow-[0_0_12px_rgba(251,191,36,0.14)]"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <Sparkles
                            className="w-4 h-4 text-amber-300 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="font-bold text-amber-100 whitespace-normal break-words">
                              {t('rookieBoost.cardName')}
                            </div>
                            <p className="text-[11px] text-amber-200/80 leading-snug whitespace-normal break-words">
                              {t('rookieBoost.cardDesc')}
                            </p>
                          </div>
                        </div>
                        <span
                          data-testid={`warehouse-card-qty-${ROOKIE_BOOST_CARD_ID}`}
                          className="font-mono-nums font-bold text-amber-300 shrink-0"
                        >
                          ×{rookieBoostQty}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-400/50 bg-amber-500/20 text-amber-200 shrink-0">
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t('rookieBoost.legendaryTag')}</span>
                        </span>
                        <button data-tone="use"
                          type="button"
                          data-testid={`warehouse-card-use-${ROOKIE_BOOST_CARD_ID}`}
                          disabled={transferLocked}
                          onClick={() => setRookiePickerOpen(true)}
                          className="min-h-[44px] md:min-h-[36px] px-4 rounded-lg md:rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer"
                        ><BtnIcon n="equip" gap />
                          {t('rookieBoost.useBtn')}
                        </button>
                      </div>
                    </div>
                  )}
                  {ownedCardRows.map(({ def, name, tier, qty }) => (
                    <div
                      key={def.id}
                      data-testid={`warehouse-card-row-${def.id}`}
                      className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-2 flex flex-col gap-1.5 text-xs min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <span className="font-medium text-slate-100 whitespace-normal break-words min-w-0 flex-1">
                          {name}
                        </span>
                        <span
                          data-testid={`warehouse-card-qty-${def.id}`}
                          className="font-mono-nums font-bold text-amber-300 shrink-0"
                        >
                          ×{qty}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            data-testid={`warehouse-card-tier-${def.id}`}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                              def.kind === 'credit'
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : def.kind === 'wp'
                                  ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                                  : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                            }`}
                          >
                            T{tier}
                            {def.kind === 'wp' ? ` · ${t('gear.warCard.tag')}` : ''}
                          </span>
                        </div>
                        <div
                          data-testid={`warehouse-card-actions-${def.id}`}
                          className="flex flex-wrap items-center gap-1.5 max-w-full"
                        >
                          <button data-tone="use"
                            type="button"
                            data-testid={`warehouse-card-use1-${def.id}`}
                            onClick={() => handleRequestRedeemCard(def.id, 1, false)}
                            className="min-h-[34px] px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold text-xs cursor-pointer"
                          ><BtnIcon n="equip" gap />
                            {def.kind === 'wp'
                              ? t('gear.warCard.useOne')
                              : t('warehouse.cardUseOne')}
                          </button>
                          <button data-tone="use"
                            type="button"
                            data-testid={`warehouse-card-useall-${def.id}`}
                            onClick={() => handleRequestRedeemCard(def.id, qty, true)}
                            className="min-h-[34px] px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                          ><BtnIcon n="equip" gap />
                            {def.kind === 'wp'
                              ? t('gear.warCard.useAll')
                              : t('warehouse.cardUseAll')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cardResultText && (
                <div
                  data-testid="warehouse-card-result"
                  className={`text-xs font-medium px-2.5 py-1.5 rounded border break-words ${
                    cardResultIsError
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  }`}
                >
                  {cardResultText}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Voucher Section */}
        <section
          data-testid="warehouse-voucher-section"
          className={`rounded-lg border border-purple-500/30 bg-[#0B111C]/90 px-3 min-w-0 w-full ${
            ownedVoucherRows.length > 0 ? 'py-3 space-y-2.5' : 'py-2'
          }`}
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 min-w-0 ${
              !collapsedGroups.vouchers && ownedVoucherRows.length > 0
                ? 'pb-1.5 border-b border-slate-800/80'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <button
                type="button"
                data-testid="bag-group-toggle-vouchers"
                aria-expanded={!collapsedGroups.vouchers}
                onClick={() => toggleGroup('vouchers')}
                className="text-xs md:text-sm font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer text-left hover:text-purple-200 transition-colors min-w-0"
              >
                <Ticket className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
                <span>
                  {t('warehouse.voucherSectionTitle', { count: totalOwnedVouchers })}
                </span>
                {collapsedGroups.vouchers ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
              </button>
              {ownedVoucherRows.length === 0 && (
                <span
                  data-testid="warehouse-voucher-empty"
                  className="text-xs text-slate-500 whitespace-normal break-words min-w-0"
                >
                  — {t('warehouse.voucherEmpty')}
                </span>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none min-w-0">
              <input
                type="checkbox"
                data-testid="warehouse-voucher-auto-toggle"
                checked={autoVoucherEnabled}
                onChange={(e) => setAutoVoucherEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-600 bg-slate-900 accent-purple-500 cursor-pointer shrink-0"
              />
              <span className="whitespace-normal break-words">
                {t('warehouse.voucherAutoToggle')}
              </span>
            </label>
          </div>

          {!collapsedGroups.vouchers && (
            <div
              data-testid="bag-group-body-vouchers"
              className={ownedVoucherRows.length > 0 ? 'min-w-0' : 'hidden'}
            >
              {ownedVoucherRows.length > 0 && (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2 min-w-0">
                  {ownedVoucherRows.map(({ def, name, qty }) => (
                    <div
                      key={def.id}
                      data-testid={`warehouse-voucher-row-${def.id}`}
                      className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-2 flex items-start justify-between gap-2 text-xs min-w-0"
                    >
                      <span className="font-medium text-slate-100 whitespace-normal break-words min-w-0">
                        {name}
                      </span>
                      <span
                        data-testid={`warehouse-voucher-qty-${def.id}`}
                        className="font-mono-nums font-bold text-purple-300 shrink-0"
                      >
                        ×{qty}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Buff Cards Section ("Thẻ buff") */}
        <section
          data-testid="warehouse-buff-card-section"
          className={`rounded-lg border border-emerald-500/30 bg-[#0B111C]/90 px-3 min-w-0 w-full ${
            ownedBuffCardRows.length > 0 ||
            activeBuffRows.length > 0 ||
            buffResultText
              ? 'py-3 space-y-2.5'
              : 'py-2'
          }`}
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 min-w-0 ${
              !collapsedGroups.buffCards &&
              (ownedBuffCardRows.length > 0 ||
                activeBuffRows.length > 0 ||
                buffResultText)
                ? 'pb-1.5 border-b border-slate-800/80'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <button
                type="button"
                data-testid="bag-group-toggle-buffCards"
                aria-expanded={!collapsedGroups.buffCards}
                onClick={() => toggleGroup('buffCards')}
                className="text-xs md:text-sm font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer text-left hover:text-emerald-200 transition-colors min-w-0"
              >
                <Sparkles
                  className="w-4 h-4 text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {t('warehouse.buffSectionTitle', {
                    count: totalOwnedBuffCards,
                  })}
                </span>
                {collapsedGroups.buffCards ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
              </button>
              {ownedBuffCardRows.length === 0 && (
                <span
                  data-testid="warehouse-buff-empty"
                  className="text-xs text-slate-500 whitespace-normal break-words min-w-0"
                >
                  — {t('warehouse.buffEmpty')}
                </span>
              )}
            </div>
          </div>

          {!collapsedGroups.buffCards && (
            <div
              data-testid="bag-group-body-buffCards"
              className={
                ownedBuffCardRows.length > 0 ||
                activeBuffRows.length > 0 ||
                buffResultText
                  ? 'space-y-2.5 min-w-0'
                  : 'hidden'
              }
            >
              {/* Active Buffs strip ("Buff đang chạy") */}
              {(ownedBuffCardRows.length > 0 || activeBuffRows.length > 0) && (
                <div
                  data-testid="warehouse-active-buffs"
                  className="rounded border border-emerald-500/25 bg-slate-950/80 p-2 space-y-1.5 min-w-0"
                >
                  <div className="text-[11px] font-semibold text-emerald-300">
                    {t('warehouse.activeBuffsTitle')}
                  </div>
                  {activeBuffRows.length === 0 ? (
                    <p
                      data-testid="warehouse-active-buffs-empty"
                      className="text-[11px] text-slate-500 whitespace-normal break-words"
                    >
                      {t('warehouse.activeBuffsEmpty')}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 min-w-0">
                      {activeBuffRows.map((ab) => (
                        <div
                          key={ab.kind}
                          data-testid={`warehouse-active-buff-${ab.kind}`}
                          className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-100 min-w-0"
                        >
                          <CatalogIcon
                            row={
                              getCatalogRow(
                                ab.iconId,
                                adminConfig.iconCatalogMods
                              ) ?? null
                            }
                            size="sm"
                            showBadges={false}
                            showArrowBadge={false}
                          />
                          <span className="whitespace-normal break-words">
                            {t('buffCard.activeEntry', {
                              stat: ab.label,
                              pct: ab.pct,
                              tier: ab.tier,
                              battles: ab.battles,
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {ownedBuffCardRows.length > 0 && (
                <div className="space-y-2 min-w-0">
                  {ownedBuffCardRows.map(({ def, name, qty, pct }) => (
                    <div
                      key={def.id}
                      data-testid={`warehouse-buff-row-${def.id}`}
                      className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-2 flex flex-col gap-1.5 text-xs min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <CatalogIcon
                            row={
                              getCatalogRow(
                                def.iconId,
                                adminConfig.iconCatalogMods
                              ) ?? null
                            }
                            size="sm"
                            showBadges={false}
                            showArrowBadge={false}
                          />
                          <span className="font-medium text-slate-100 whitespace-normal break-words min-w-0 flex-1">
                            {name}
                          </span>
                        </div>
                        <span
                          data-testid={`warehouse-buff-qty-${def.id}`}
                          className="font-mono-nums font-bold text-emerald-300 shrink-0"
                        >
                          ×{qty}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="text-[11px] text-slate-400 min-w-0">
                          T{def.tier} · +{pct}%
                        </span>
                        <div
                          data-testid={`warehouse-buff-actions-${def.id}`}
                          className="flex flex-wrap items-center gap-1.5 max-w-full"
                        >
                          <button data-tone="use"
                            type="button"
                            data-testid={`warehouse-buff-use1-${def.id}`}
                            onClick={() => handleUseBuffCard(def.id)}
                            className="min-h-[34px] px-2.5 rounded border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs cursor-pointer"
                          ><BtnIcon n="equip" gap />
                            {t('warehouse.buffUseOne')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {buffResultText && (
                <div
                  data-testid="warehouse-buff-result"
                  className={`text-xs font-medium px-2.5 py-1.5 rounded border break-words ${
                    buffResultIsError
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  }`}
                >
                  {buffResultText}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Medals Section ("Huân chương") */}
        <section
          data-testid="warehouse-medal-section"
          className={`rounded-lg border border-violet-500/30 bg-[#0B111C]/90 px-3 min-w-0 w-full ${
            ownedMedalRows.length > 0 || medalResultText
              ? 'py-3 space-y-2.5'
              : 'py-2'
          }`}
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 min-w-0 ${
              !collapsedGroups.medals && (ownedMedalRows.length > 0 || medalResultText)
                ? 'pb-1.5 border-b border-slate-800/80'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <button
                type="button"
                data-testid="bag-group-toggle-medals"
                aria-expanded={!collapsedGroups.medals}
                onClick={() => toggleGroup('medals')}
                className="text-xs md:text-sm font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer text-left hover:text-violet-200 transition-colors min-w-0"
              >
                <CatalogIcon
                  row={
                    getCatalogRow(MEDAL_ICON_ID, adminConfig.iconCatalogMods) ??
                    null
                  }
                  size="sm"
                  showBadges={false}
                  showArrowBadge={false}
                />
                <span>
                  {t('warehouse.medalSectionTitle', { count: totalOwnedMedals })}
                </span>
                {collapsedGroups.medals ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
              </button>
              {ownedMedalRows.length === 0 && (
                <span
                  data-testid="warehouse-medal-empty"
                  className="text-xs text-slate-500 whitespace-normal break-words min-w-0"
                >
                  — {t('warehouse.medalEmpty')}
                </span>
              )}
            </div>
            {ownedMedalRows.length > 0 && (
              <span className="text-[11px] text-slate-400 italic whitespace-normal break-words min-w-0">
                {t('warehouse.medalLore')}
              </span>
            )}
          </div>

          {!collapsedGroups.medals && (
            <div
              data-testid="bag-group-body-medals"
              className={
                ownedMedalRows.length > 0 || medalResultText
                  ? 'space-y-2.5 min-w-0'
                  : 'hidden'
              }
            >
              {ownedMedalRows.length > 0 && (
                <div className="space-y-2 min-w-0">
                  {ownedMedalRows.map(({ id, tier, name, wp, qty }) => (
                    <div
                      key={id}
                      data-testid={`warehouse-medal-row-${id}`}
                      className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-2 flex flex-col gap-1.5 text-xs min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-2 min-w-0 flex-1">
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
                          <span className="font-medium text-slate-100 whitespace-normal break-words min-w-0 flex-1">
                            {name}
                          </span>
                        </div>
                        <span
                          data-testid={`warehouse-medal-qty-${id}`}
                          className="font-mono-nums font-bold text-violet-300 shrink-0"
                        >
                          ×{qty}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="text-[11px] text-slate-400 min-w-0">
                          T{tier} · +{wp.toLocaleString(numberLocale)} WP
                        </span>
                        <div
                          data-testid={`warehouse-medal-actions-${id}`}
                          className="flex flex-wrap items-center gap-1.5 max-w-full"
                        >
                          <button data-tone="use"
                            type="button"
                            data-testid={`warehouse-medal-use1-${id}`}
                            onClick={() => handleRedeemMedal(id, 1)}
                            className="min-h-[34px] px-2.5 rounded border border-violet-500/50 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 font-semibold text-xs cursor-pointer"
                          ><BtnIcon n="equip" gap />
                            {t('warehouse.medalUseOne')}
                          </button>
                          <button data-tone="use"
                            type="button"
                            data-testid={`warehouse-medal-useall-${id}`}
                            onClick={() => handleRedeemMedal(id, qty)}
                            className="min-h-[34px] px-2.5 rounded bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold text-xs cursor-pointer"
                          ><BtnIcon n="equip" gap />
                            {t('warehouse.medalUseAll')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {medalResultText && (
                <div
                  data-testid="warehouse-medal-result"
                  className={`text-xs font-medium px-2.5 py-1.5 rounded border break-words ${
                    medalResultIsError
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  }`}
                >
                  {medalResultText}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Replace Active Buff Confirm Dialog */}
      <BottomSheet
        open={pendingBuffReplace !== null}
        onClose={() => setPendingBuffReplace(null)}
        title={t('warehouse.buffConfirmTitle')}
        footer={
          pendingBuffReplace ? (
            <div className="flex items-center justify-end gap-2">
              <button data-tone="quiet"
                type="button"
                data-testid="warehouse-buff-cancel-btn"
                onClick={() => setPendingBuffReplace(null)}
                className="min-h-[40px] px-3.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('warehouse.buffCancelBtn')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="warehouse-buff-confirm-btn"
                onClick={() =>
                  handleUseBuffCard(pendingBuffReplace.cardId, true)
                }
                className="min-h-[40px] px-3.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('warehouse.buffConfirmBtn')}
              </button>
            </div>
          ) : undefined
        }
      >
        {pendingBuffReplace && (
          <p
            data-testid="warehouse-buff-confirm-body"
            className="text-sm text-slate-200 leading-relaxed"
          >
            {t('warehouse.buffConfirmBody', {
              old: getBuffCardName(
                lang,
                pendingBuffReplace.kind,
                pendingBuffReplace.previousTier
              ),
              next: getBuffCardName(
                lang,
                pendingBuffReplace.kind,
                pendingBuffReplace.nextTier
              ),
            })}
          </p>
        )}
      </BottomSheet>

      {/* EXP Card Waste Confirm Dialog */}
      <BottomSheet
        open={pendingCardWasteConfirm !== null}
        onClose={() => setPendingCardWasteConfirm(null)}
        title={t('warehouse.cardWasteConfirmTitle')}
        footer={
          pendingCardWasteConfirm ? (
            <div className="flex items-center justify-end gap-2">
              <button data-tone="quiet"
                type="button"
                data-testid="warehouse-card-waste-cancel-btn"
                onClick={() => setPendingCardWasteConfirm(null)}
                className="min-h-[40px] px-3.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('warehouse.cardWasteCancelBtn')}
              </button>
              <button data-tone="use"
                type="button"
                data-testid="warehouse-card-waste-confirm-btn"
                onClick={() =>
                  handleRedeemCard(
                    pendingCardWasteConfirm.cardId,
                    pendingCardWasteConfirm.qty
                  )
                }
                className="min-h-[40px] px-3.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              ><BtnIcon n="equip" gap />
                {t('warehouse.cardWasteUseBtn')}
              </button>
            </div>
          ) : undefined
        }
      >
        {pendingCardWasteConfirm && (
          <div
            data-testid="warehouse-card-waste-confirm-body"
            className="space-y-1.5 text-sm text-slate-200 leading-relaxed"
          >
            <p>
              {t('warehouse.cardWasteConfirmBody', {
                applied:
                  pendingCardWasteConfirm.appliedExp.toLocaleString(
                    numberLocale
                  ),
                card:
                  pendingCardWasteConfirm.totalCardExp.toLocaleString(
                    numberLocale
                  ),
                wasted:
                  pendingCardWasteConfirm.wastedExp.toLocaleString(
                    numberLocale
                  ),
              })}
            </p>
            {pendingCardWasteConfirm.qty > 1 && (
              <p className="text-xs text-amber-300 font-mono-nums">
                {t('warehouse.cardWasteBatchNote', {
                  cards: pendingCardWasteConfirm.qty,
                  levels: pendingCardWasteConfirm.levelsGained,
                })}
              </p>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Rookie Boost Card GEAR Picker (LEVEL-FLOOR-3b ITEM 1) */}
      <BottomSheet
        open={rookiePickerOpen}
        onClose={() => setRookiePickerOpen(false)}
        testId="rookie-boost-gear-picker"
        title={t('rookieBoost.pickerTitle')}
        subtitle={t('rookieBoost.pickerSubtitle')}
      >
        <div className="space-y-2 min-w-0">
          {ownedGearsForRookieBoost.map(({ classId, name, level, preview }) => {
            const isOk = preview.ok;
            const isAtTarget = !isOk && preview.reason === 'at_target';
            return (
              <button
                key={classId}
                type="button"
                data-testid={`rookie-boost-pick-${classId}`}
                disabled={!isOk}
                onClick={() => {
                  setRookiePickerOpen(false);
                  setRookieConfirmGearId(classId);
                }}
                className={`w-full min-h-[48px] px-3 py-2.5 rounded-lg border text-left flex flex-wrap items-center justify-between gap-2 transition-colors min-w-0 ${
                  isOk
                    ? 'border-amber-500/50 bg-slate-900/90 hover:border-amber-400 hover:bg-amber-950/25 text-slate-100 cursor-pointer'
                    : 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-70 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm break-words">
                    {name}{' '}
                    <span className="font-mono-nums text-xs text-slate-400">
                      (Lv {level})
                    </span>
                  </div>
                </div>
                {isOk ? (
                  <span
                    data-testid={`rookie-boost-pick-preview-${classId}`}
                    className="inline-flex items-center gap-1 text-xs font-mono-nums font-bold text-amber-300 shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {t('rookieBoost.levelJump', {
                        from: preview.fromLevel,
                        to: preview.toLevel,
                      })}
                    </span>
                  </span>
                ) : (
                  <span
                    data-testid={`rookie-boost-pick-reason-${classId}`}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 whitespace-normal break-words"
                  >
                    {isAtTarget ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-slate-500 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{getRookieBoostReasonText(preview.reason, t)}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* Rookie Boost Card Shared Confirm Dialog (LEVEL-FLOOR-3b ITEM 2) */}
      <RookieBoostDialog
        open={rookieConfirmGearId !== null}
        gearId={rookieConfirmGearId}
        onClose={() => setRookieConfirmGearId(null)}
      />
    </div>
  );
}
