import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Award,
  Check,
  Info,
  KeyRound,
  Lock,
  Plus,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AircraftHubTabs } from './HubTabBars';
import {
  ACTIVE_SLOTS_HARD_MAX,
  getActiveSlotUnlockGearLevel,
  getEffectiveSkillMaxLevel,
  getPassiveSlotUnlockGearLevel,
  getUnlockedActiveSlots,
  getUnlockedPassiveSlots,
  sanitizeActiveSlotsConfig,
  sanitizePassiveSlotsConfig,
} from '../data/balance';
import { getCatalogRow } from '../data/iconCatalog';
import {
  getEffectiveSkillCooldown,
  getOpeningCardById,
  getOpeningCardsList,
  getSkillById,
  getSkillCardId,
  getSkillCardPrice,
  getSkillTier,
} from '../data/skills';
import {
  isCardInWpShopStock,
  resolveCardShopConfig,
} from '../engine/cardShop';
import {
  getEffectiveSpCost,
  getGearPassiveBonuses,
  getRequiredGearLevelForSkillLevel,
  getSkillLearnOrUpgradeCost,
  getSkillsForClass,
  getSkillWpLearnOrUpgradeCost,
  validateEquipPassiveSkill,
  validateEquipSkillOnBar,
  validateLearnOrUpgradeSkill,
} from '../engine/skills';
import {
  formatNumber,
  getClassCode,
  getClassName,
  getSkillCategoryLabel,
  getSkillDesc,
  getSkillName,
  useI18n,
} from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type {
  IconCatalogModRow,
  SkillCategory,
  SkillDefinition,
  SkillTierKind,
} from '../types/game';
import {
  formatSkillRealSummary,
  type SkillRealSummary,
} from '../utils/skillDisplay';
import { BottomSheet } from './BottomSheet';
import { CatalogIcon } from './CatalogIcon';
import { FighterSvg } from './FighterSvg';
import { ClassIcon } from './GameIcons';
import { RowActionButton } from './RowActionButton';
import { SkillIcon } from './SkillIcon';

type SkillFilter = 'all' | 'class' | 'general' | 'special_elite';

function getCategoryStyle(category: SkillCategory): string {
  switch (category) {
    case 'elite':
      return 'border-amber-400/70 bg-amber-500/15 text-amber-300';
    case 'special':
      return 'border-purple-400/70 bg-purple-500/15 text-purple-300';
    case 'passive':
      return 'border-emerald-400/70 bg-emerald-500/15 text-emerald-300';
    default:
      return 'border-slate-700 bg-slate-800/80 text-slate-300';
  }
}

function getTierBadgeStyle(tier: SkillTierKind): string {
  switch (tier) {
    case 'card':
      return 'border-pink-400/70 bg-pink-500/15 text-pink-300';
    case 'wp':
      return 'border-purple-400/70 bg-purple-500/15 text-purple-300';
    default:
      return 'border-amber-500/50 bg-amber-500/10 text-amber-300';
  }
}

function SkillSummaryInline({
  summary,
  mods,
  compact = false,
}: {
  summary: SkillRealSummary;
  mods?: readonly IconCatalogModRow[] | null;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'flex flex-wrap items-center gap-1.5 text-[11px] font-mono-nums text-slate-200'
          : 'rounded border border-slate-800/80 bg-[#080C14]/80 px-2.5 py-1.5 space-y-1 text-[11px] font-mono-nums'
      }
    >
      <div className="flex flex-wrap items-center gap-1.5 text-slate-200">
        {summary.iconIds.map((iconId) => {
          const row = getCatalogRow(iconId, mods) ?? null;
          return row ? (
            <CatalogIcon
              key={iconId}
              row={row}
              size="xs"
              showBadges={false}
              showArrowBadge={false}
              className="shrink-0"
            />
          ) : null;
        })}
        <span>{summary.primaryText}</span>
      </div>
      {!compact && summary.nextLine && (
        <div className="text-emerald-400 font-semibold">
          {summary.nextLine}
        </div>
      )}
    </div>
  );
}

export function SkillView() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const learnOrUpgradeSkill = useGameStore((s) => s.learnOrUpgradeSkill);
  const equipSkillToBar = useGameStore((s) => s.equipSkillToBar);
  const unequipSkillFromBar = useGameStore((s) => s.unequipSkillFromBar);
  const equipPassiveSkill = useGameStore((s) => s.equipPassiveSkill);
  const unequipPassiveSkill = useGameStore((s) => s.unequipPassiveSkill);
  const openWarPointShop = useGameStore((s) => s.openWarPointShop);
  const cardShopStockWp = useGameStore((s) => s.cardShopStockWp);
  const setTacticsModalOpen = useGameStore((s) => s.setTacticsModalOpen);

  const hasAnyCardInWpShop = useMemo(() => {
    const cfg = resolveCardShopConfig(adminConfig);
    if (!cfg.enabled) return true;
    const cards = getOpeningCardsList(adminConfig);
    return cards.some(
      (c) =>
        !pilot.ownedOpeningCards.includes(c.id) &&
        isCardInWpShopStock(c.id, cardShopStockWp, adminConfig)
    );
  }, [adminConfig, pilot.ownedOpeningCards, cardShopStockWp]);

  const [filter, setFilter] = useState<SkillFilter>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mobileSkillId, setMobileSkillId] = useState<string | null>(null);
  const [cardDialogSkillId, setCardDialogSkillId] = useState<string | null>(null);
  const [headerInfoOpen, setHeaderInfoOpen] = useState(false);
  const [ownedCardsInfoOpen, setOwnedCardsInfoOpen] = useState(false);
  const [barInfoOpen, setBarInfoOpen] = useState(false);
  const [passiveInfoOpen, setPassiveInfoOpen] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const passiveListRef = useRef<HTMLDivElement | null>(null);
  const activeListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!feedback) return;
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 3000);
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, [feedback]);

  const activeGear = pilot.gears[pilot.activeGearId];
  const activeGearName = getClassName(lang, activeGear.classId);
  const skillMaxLevel = getEffectiveSkillMaxLevel(adminConfig);
  const passiveSlotsCfg = useMemo(
    () => sanitizePassiveSlotsConfig(adminConfig.passiveSlots),
    [adminConfig.passiveSlots]
  );
  const unlockedPassiveSlots = getUnlockedPassiveSlots(
    activeGear.level,
    passiveSlotsCfg
  );
  const rawEquippedPassives = Array.isArray(activeGear.equippedPassives)
    ? activeGear.equippedPassives
    : [];
  const equippedPassives = rawEquippedPassives.filter(
    (id) => !(typeof id === 'string' && id.startsWith('mod_') && !getSkillById(id, adminConfig))
  );
  const activeEquippedPassives = equippedPassives.slice(0, unlockedPassiveSlots);

  const classAndGeneralSkills = useMemo(
    () => getSkillsForClass(activeGear.classId, adminConfig.skillMods),
    [activeGear.classId, adminConfig.skillMods]
  );

  const passiveSkills = useMemo(
    () => classAndGeneralSkills.filter((s) => s.category === 'passive'),
    [classAndGeneralSkills]
  );

  const activeCatalogSkills = useMemo(
    () => classAndGeneralSkills.filter((s) => s.category !== 'passive'),
    [classAndGeneralSkills]
  );

  const activeHealCooldownReduction = useMemo(
    () => getGearPassiveBonuses(activeGear, adminConfig).healCooldownTurns,
    [activeGear, adminConfig]
  );

  const filteredActiveSkills = useMemo(() => {
    return activeCatalogSkills.filter((s) => {
      if (filter === 'class') return s.classScope === activeGear.classId;
      if (filter === 'general') return s.classScope === 'general';
      if (filter === 'special_elite') {
        return s.category === 'special' || s.category === 'elite';
      }
      return true;
    });
  }, [activeCatalogSkills, filter, activeGear.classId]);

  const classOnlyCount = useMemo(
    () =>
      activeCatalogSkills.filter((s) => s.classScope === activeGear.classId)
        .length,
    [activeCatalogSkills, activeGear.classId]
  );
  const generalCount = useMemo(
    () => activeCatalogSkills.filter((s) => s.classScope === 'general').length,
    [activeCatalogSkills]
  );
  const specialEliteCount = useMemo(
    () =>
      activeCatalogSkills.filter(
        (s) => s.category === 'special' || s.category === 'elite'
      ).length,
    [activeCatalogSkills]
  );

  const handleLearnOrUpgrade = (skill: SkillDefinition) => {
    const latestGear =
      useGameStore.getState().pilot.gears[
        useGameStore.getState().pilot.activeGearId
      ];
    const prevLv = latestGear?.skillLevels[skill.id] ?? 0;
    const res = learnOrUpgradeSkill(skill.id);
    if (res.validation.ok) {
      setFeedback(
        t(
          prevLv === 0 ? 'skill.learnedFeedback' : 'skill.upgradedFeedback',
          {
            skill: getSkillName(skill, lang),
            level: res.newLevel,
            gear: activeGearName,
          }
        )
      );
    }
  };

  const handleEquip = (skill: SkillDefinition) => {
    const res = equipSkillToBar(skill.id);
    if (res.ok) {
      setFeedback(
        t('skill.equippedFeedback', {
          skill: getSkillName(skill, lang),
          gear: activeGearName,
        })
      );
    }
  };

  const handleUnequip = (skillId: string) => {
    unequipSkillFromBar(skillId);
    setFeedback(
      t('skill.unequippedFeedback', {
        skill: getSkillName(lang, skillId, adminConfig.skillMods),
        gear: activeGearName,
      })
    );
  };

  const handleEquipPassive = (skill: SkillDefinition) => {
    const res = equipPassiveSkill(skill.id);
    if (res.ok) {
      setFeedback(
        t('skill.passiveEquippedFeedback', {
          skill: getSkillName(skill, lang),
          gear: activeGearName,
        })
      );
    }
  };

  const handleUnequipPassive = (skillId: string) => {
    unequipPassiveSkill(skillId);
    setFeedback(
      t('skill.passiveUnequippedFeedback', {
        skill: getSkillName(lang, skillId, adminConfig.skillMods),
        gear: activeGearName,
      })
    );
  };

  const scrollToBestSkill = (kind: 'active' | 'passive') => {
    const pool = kind === 'passive' ? passiveSkills : activeCatalogSkills;
    const unequippedLearned = pool.find((s) => {
      const lv = activeGear.skillLevels[s.id] ?? 0;
      if (lv < 1) return false;
      return kind === 'passive'
        ? !activeEquippedPassives.includes(s.id)
        : !activeGear.equippedSkillBar.includes(s.id);
    });
    const learnable =
      unequippedLearned ??
      pool.find(
        (s) =>
          validateLearnOrUpgradeSkill(
            pilot,
            activeGear.classId,
            s.id,
            adminConfig
          ).ok
      );
    if (kind === 'active' && filter !== 'all') {
      setFilter('all');
    }
    const targetId = learnable?.id;
    const scrollFn = () => {
      if (targetId) {
        const el = document.querySelector<HTMLElement>(
          `[data-testid="skill-row-${targetId}"]`
        );
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
      }
      const container =
        kind === 'passive' ? passiveListRef.current : activeListRef.current;
      if (container && typeof container.scrollIntoView === 'function') {
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    window.requestAnimationFrame(scrollFn);
  };

  const renderSkillRowActions = (
    skill: SkillDefinition,
    kind: 'active' | 'passive'
  ) => {
    const currentLv = activeGear.skillLevels[skill.id] ?? 0;
    const isLearned = currentLv >= 1;
    const nextLv = Math.min(skillMaxLevel, currentLv + 1);
    const tier = getSkillTier(skill, activeGear.classId, adminConfig);
    const learnVal = validateLearnOrUpgradeSkill(
      pilot,
      activeGear.classId,
      skill.id,
      adminConfig
    );
    const cost = getSkillLearnOrUpgradeCost(skill, nextLv);
    const wpCost =
      tier === 'wp'
        ? getSkillWpLearnOrUpgradeCost(skill, nextLv, adminConfig)
        : 0;
    const priceText =
      tier === 'wp'
        ? `${formatNumber(lang, wpCost)} WP`
        : `${formatNumber(lang, cost)} CR`;
    const isEquipped =
      kind === 'passive'
        ? activeEquippedPassives.includes(skill.id)
        : activeGear.equippedSkillBar.includes(skill.id);
    const equipVal =
      kind === 'passive'
        ? validateEquipPassiveSkill(activeGear, skill.id, adminConfig)
        : validateEquipSkillOnBar(activeGear, skill.id, adminConfig);
    const canEquipInline = isLearned && !isEquipped && equipVal.ok;
    const requiredCardId =
      tier === 'card' ? getSkillCardId(skill) : undefined;
    const actionLabel = isLearned
      ? t('rowAction.upgrade', { level: nextLv })
      : t('rowAction.learn');

    const equipBtn = canEquipInline ? (
      <RowActionButton
        label={t('rowAction.equip')}
        tone="secondary"
        testId={`skill-equip-btn-${skill.id}`}
        onClick={() =>
          kind === 'passive' ? handleEquipPassive(skill) : handleEquip(skill)
        }
        className="flex-1 sm:flex-none"
      />
    ) : null;

    let mainAction: ReactNode = null;
    if (learnVal.reason === 'max_level') {
      mainAction = (
        <span
          data-testid={`skill-max-${skill.id}`}
          className="text-[11px] font-bold text-emerald-400 whitespace-nowrap shrink-0 px-1.5"
        >
          {t('rowAction.maxLevel')}
        </span>
      );
    } else if (learnVal.reason === 'missing_card') {
      const inStock =
        Boolean(requiredCardId) &&
        isCardInWpShopStock(requiredCardId!, cardShopStockWp, adminConfig);
      mainAction = inStock ? (
        <RowActionButton
          label={t('rowAction.buyCard')}
          sub={t('rowAction.wpShop')}
          tone="wp"
          testId={`skill-action-btn-${skill.id}`}
          onClick={openWarPointShop}
          className="flex-1 sm:flex-none"
        />
      ) : (
        <RowActionButton
          label={t('rowAction.needCard')}
          sub={t('rowAction.notForSale')}
          tone="wp"
          blocked
          testId={`skill-action-btn-${skill.id}`}
          onClick={() => {}}
          onBlockedClick={() => setMobileSkillId(skill.id)}
          className="flex-1 sm:flex-none"
        />
      );
    } else if (learnVal.reason === 'level_too_low') {
      const reqLv =
        learnVal.requiredGearLevel ??
        getRequiredGearLevelForSkillLevel(skill, nextLv, skillMaxLevel);
      mainAction = (
        <RowActionButton
          label={actionLabel}
          sub={t('rowAction.needGearLv', { level: reqLv })}
          tone={tier === 'wp' ? 'wp' : 'primary'}
          blocked
          testId={`skill-action-btn-${skill.id}`}
          onClick={() => {}}
          onBlockedClick={() => setMobileSkillId(skill.id)}
          className="flex-1 sm:flex-none"
        />
      );
    } else if (learnVal.reason === 'insufficient_credits') {
      const short = Math.max(0, (learnVal.cost ?? cost) - pilot.credits);
      mainAction = (
        <RowActionButton
          label={actionLabel}
          sub={t('rowAction.shortCr', { amount: formatNumber(lang, short) })}
          tone="primary"
          blocked
          testId={`skill-action-btn-${skill.id}`}
          onClick={() => {}}
          onBlockedClick={() => setMobileSkillId(skill.id)}
          className="flex-1 sm:flex-none"
        />
      );
    } else if (learnVal.reason === 'insufficient_wp') {
      const short = Math.max(
        0,
        (learnVal.wpCost ?? wpCost) - (pilot.warPoints ?? 0)
      );
      mainAction = (
        <RowActionButton
          label={actionLabel}
          sub={t('rowAction.shortWp', { amount: formatNumber(lang, short) })}
          tone="wp"
          blocked
          testId={`skill-action-btn-${skill.id}`}
          onClick={() => {}}
          onBlockedClick={() => setMobileSkillId(skill.id)}
          className="flex-1 sm:flex-none"
        />
      );
    } else if (learnVal.ok) {
      mainAction = (
        <RowActionButton
          label={actionLabel}
          sub={priceText}
          tone={tier === 'wp' ? 'wp' : 'primary'}
          testId={`skill-action-btn-${skill.id}`}
          onClick={() => handleLearnOrUpgrade(skill)}
          className="flex-1 sm:flex-none"
        />
      );
    }

    const actionCount = (equipBtn ? 1 : 0) + (mainAction && learnVal.reason !== 'max_level' ? 1 : 0);
    return {
      hasTwoActions: actionCount === 2,
      node: (
        <div
          className={`flex items-center gap-1.5 shrink-0 ${
            actionCount === 2 ? 'w-full sm:w-auto' : ''
          }`}
        >
          {equipBtn}
          {mainAction}
        </div>
      ),
    };
  };

  const ownedCardEntries = useMemo(() => {
    const seen = new Set<string>();
    const entries: Array<{
      cardId: string;
      skill: SkillDefinition;
      priceWp: number;
    }> = [];
    for (const cardId of pilot.ownedOpeningCards) {
      if (!cardId || seen.has(cardId)) continue;
      seen.add(cardId);
      const card = getOpeningCardById(cardId, adminConfig);
      if (!card) continue;
      const skill = getSkillById(card.skillId, adminConfig);
      if (!skill) continue;
      entries.push({
        cardId,
        skill,
        priceWp: getSkillCardPrice(card, adminConfig),
      });
    }
    return entries;
  }, [pilot.ownedOpeningCards, adminConfig]);

  const mobileSelectedSkill = mobileSkillId
    ? getSkillById(mobileSkillId, adminConfig) ?? null
    : null;
  const cardDialogSkill = cardDialogSkillId
    ? getSkillById(cardDialogSkillId, adminConfig) ?? null
    : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <AircraftHubTabs
        help={{
          open: headerInfoOpen,
          onToggle: () => setHeaderInfoOpen((v) => !v),
          btnTestId: 'skill-header-info-btn',
          ariaLabel: t('skill.pageTitle', { gear: activeGearName }),
          text: t('skill.pageSubtitle', {
            gear: activeGearName,
            max: skillMaxLevel,
          }),
          textTestId: 'skill-header-info-text',
        }}
      />
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 pb-20 sm:pb-8 space-y-4 sm:space-y-5">
      {/* Compact Active Gear Identity + Balances */}
      <div className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-3.5 py-2 sm:px-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:flex w-9 h-9 shrink-0 rounded-lg border border-slate-800 bg-[#070B12] items-center justify-center">
            <FighterSvg
              classId={activeGear.classId}
              side="ally"
              facing="right"
              size="sm"
              className="w-7 h-7"
            />
          </div>
          <span className="text-sm font-semibold text-slate-100 whitespace-nowrap truncate">
            {activeGearName}
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
            <ClassIcon classId={activeGear.classId} className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t('common.levelShort')}
              {activeGear.level}
            </span>
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-4 shrink-0">
          <div className="text-right font-mono-nums">
            <div className="text-[11px] text-slate-400">
              {t('shop.availableCredits')}
            </div>
            <div className="text-base font-bold text-amber-400">
              {formatNumber(lang, pilot.credits)} CR
            </div>
          </div>

          <div className="text-right font-mono-nums pl-4 border-l border-slate-800">
            <div className="text-[11px] text-slate-400">
              {t('shop.availableWp')}
            </div>
            <div className="text-base font-bold text-purple-300 flex items-center justify-end gap-1">
              <Award className="w-4 h-4 text-purple-400" />
              <span>{formatNumber(lang, pilot.warPoints ?? 0)} WP</span>
            </div>
          </div>
        </div>
      </div>

      {/* Inline top feedback removed in favor of fixed bottom toast below */}

      {ownedCardEntries.length > 0 && (
        <section
          data-testid="owned-skill-cards-bar"
          className="rounded-lg border border-pink-500/30 bg-[#0C121D]/95 p-3 sm:p-3.5 space-y-2"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <KeyRound className="w-4 h-4 text-pink-300 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-100 whitespace-nowrap truncate">
                {t('skill.ownedCardsTitle', { count: ownedCardEntries.length })}
              </h2>
              <button
                type="button"
                data-testid="skill-owned-cards-info-btn"
                aria-expanded={ownedCardsInfoOpen}
                aria-label={t('skill.ownedCardsTitle', { count: ownedCardEntries.length })}
                onClick={() => setOwnedCardsInfoOpen((v) => !v)}
                className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 rounded inline-flex items-center justify-center text-slate-400 hover:text-amber-300 cursor-pointer shrink-0"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            {ownedCardsInfoOpen && (
              <p className="text-[11px] text-slate-400">
                {t('skill.ownedCardsHint')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ownedCardEntries.map((entry) => {
              const learnedLv =
                entry.skill.classScope === activeGear.classId ||
                entry.skill.classScope === 'general'
                  ? activeGear.skillLevels[entry.skill.id] ?? 0
                  : 0;
              return (
                <button
                  key={entry.cardId}
                  type="button"
                  data-testid={`owned-skill-card-${entry.cardId}`}
                  onClick={() => setCardDialogSkillId(entry.skill.id)}
                  className="px-2.5 py-1.5 rounded-md border border-pink-500/40 bg-pink-500/10 hover:bg-pink-500/20 text-xs text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <SkillIcon
                    icon={entry.skill.icon}
                    className="w-3.5 h-3.5 text-pink-300 shrink-0"
                  />
                  <span className="font-semibold">
                    {getSkillName(entry.skill, lang)}
                  </span>
                  {entry.skill.classScope !== 'general' && (
                    <span className="text-[10px] text-slate-400">
                      ({getClassName(lang, entry.skill.classScope)})
                    </span>
                  )}
                  {learnedLv > 0 && (
                    <span className="text-[10px] font-mono-nums text-emerald-300 font-semibold">
                      Lv.{Math.min(skillMaxLevel, learnedLv)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 1. ACTIVE SKILL BAR (unlocked by gear level, hard max 9) */}
      {(() => {
        const activeSlotsCfg = sanitizeActiveSlotsConfig(adminConfig.activeSlots);
        const unlockedActiveSlots = getUnlockedActiveSlots(
          activeGear.level,
          activeSlotsCfg
        );
        const visibleActiveSlotCount = Math.min(
          ACTIVE_SLOTS_HARD_MAX,
          Math.max(unlockedActiveSlots, activeGear.equippedSkillBar.length)
        );
        const nextActiveUnlockGearLv =
          unlockedActiveSlots < activeSlotsCfg.max &&
          visibleActiveSlotCount < ACTIVE_SLOTS_HARD_MAX
            ? getActiveSlotUnlockGearLevel(unlockedActiveSlots, activeSlotsCfg)
            : null;
        return (
          <section className="rounded-lg border border-amber-500/40 bg-[#0C121D]/95 p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap truncate">
                    {t('skill.barTitle', {
                      used: activeGear.equippedSkillBar.length,
                      max: unlockedActiveSlots,
                    })}
                  </h2>
                  <button
                    type="button"
                    data-testid="skill-bar-info-btn"
                    aria-expanded={barInfoOpen}
                    aria-label={t('skill.barTitle', {
                      used: activeGear.equippedSkillBar.length,
                      max: unlockedActiveSlots,
                    })}
                    onClick={() => setBarInfoOpen((v) => !v)}
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 rounded inline-flex items-center justify-center text-slate-400 hover:text-amber-300 cursor-pointer shrink-0"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                {barInfoOpen && (
                  <p
                    data-testid="skill-bar-info-text"
                    className="text-xs text-slate-400 mt-0.5"
                  >
                    {t('skill.barHint')}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setTacticsModalOpen(true)}
                  className="min-h-[44px] md:min-h-0 md:h-8 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg md:rounded border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {t('auto.tacticsBtn')} ({activeGear.tactics.rules.length})
                  </span>
                </button>
                {hasAnyCardInWpShop ? (
                  <button
                    type="button"
                    onClick={openWarPointShop}
                    className="min-h-[44px] md:min-h-0 md:h-8 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg md:rounded border border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-w-0"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t('skill.getCardInWpShop')}</span>
                  </button>
                ) : (
                  <span className="min-h-[44px] md:min-h-0 md:h-8 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg md:rounded border border-slate-800 bg-slate-900/50 text-slate-400 text-xs whitespace-nowrap min-w-0">
                    <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{t('skill.cardNotInWpShop')}</span>
                  </span>
                )}
              </div>
            </div>

            <div
              data-testid="active-slots-row"
              className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
            >
              {(() => {
                const filledIndices: number[] = [];
                const emptyIndices: number[] = [];
                for (let i = 0; i < visibleActiveSlotCount; i++) {
                  const sid = activeGear.equippedSkillBar[i];
                  if (sid && getSkillById(sid, adminConfig)) {
                    filledIndices.push(i);
                  } else {
                    emptyIndices.push(i);
                  }
                }
                return (
                  <>
                    {filledIndices.map((idx) => {
                      const skillId = activeGear.equippedSkillBar[idx];
                      const skill = getSkillById(skillId, adminConfig)!;
                      const rawLv = activeGear.skillLevels[skill.id] ?? 1;
                      const lv = Math.min(skillMaxLevel, rawLv);
                      const slotSp = getEffectiveSpCost(
                        skill,
                        activeGear,
                        adminConfig
                      );
                      const slotCd = getEffectiveSkillCooldown(
                        skill,
                        activeHealCooldownReduction
                      );
                      const slotSummary = formatSkillRealSummary(
                        skill,
                        rawLv,
                        lang,
                        adminConfig,
                        slotSp,
                        slotCd
                      );
                      return (
                        <div
                          key={skill.id}
                          title={slotSummary.tooltipText}
                          onClick={() => setMobileSkillId(skill.id)}
                          className={`min-h-[60px] sm:min-h-0 sm:h-[48px] sm:max-h-[48px] sm:min-w-[150px] sm:max-w-[220px] rounded-md border px-2 py-1.5 flex items-center justify-between gap-1.5 bg-[#080C14] relative cursor-pointer hover:bg-[#0D1422] transition-colors ${
                            skill.category === 'elite'
                              ? 'border-amber-400/70'
                              : skill.category === 'special'
                              ? 'border-purple-400/70'
                              : 'border-sky-500/40'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-6 h-6 rounded bg-slate-900 border border-slate-700 flex items-center justify-center text-amber-300 shrink-0">
                              <SkillIcon icon={skill.icon} className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="text-[11px] font-bold text-slate-100 truncate">
                                {getSkillName(skill, lang)}
                              </div>
                              <div className="text-[10px] font-mono-nums text-sky-300 truncate">
                                Lv.{lv} · {slotSp} SP
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnequip(skill.id);
                            }}
                            title={t('skill.unequipBtn')}
                            className="w-6 h-6 sm:w-5 sm:h-5 rounded bg-slate-800 hover:bg-red-500/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                    {/* Phone: collapse all empty active slots into one tile */}
                    {emptyIndices.length > 0 && (
                      <button
                        type="button"
                        data-testid="active-slots-empty-collapsed"
                        onClick={() => scrollToBestSkill('active')}
                        className="sm:hidden min-h-[44px] rounded-md border border-dashed border-slate-700 bg-[#080C14]/70 px-3 py-2 flex items-center justify-center gap-1.5 text-slate-300 text-xs font-semibold cursor-pointer hover:border-amber-400/50"
                      >
                        {t('skill.emptySlotsCollapsed', {
                          count: emptyIndices.length,
                        })}
                      </button>
                    )}
                    {/* PC: compact <=48px empty slot tiles */}
                    {emptyIndices.map((idx) => (
                      <button
                        key={`empty-${idx}`}
                        type="button"
                        data-testid={`active-slot-${idx}`}
                        onClick={() => scrollToBestSkill('active')}
                        className="hidden sm:flex min-w-[78px] h-[48px] max-h-[48px] rounded-md border border-dashed border-slate-800 bg-[#080C14]/70 px-2.5 flex-col items-center justify-center text-slate-500 hover:text-slate-300 hover:border-amber-500/40 text-[10px] cursor-pointer"
                      >
                        <span className="font-mono-nums">#{idx + 1}</span>
                        <span>{t('skill.emptySlot')}</span>
                      </button>
                    ))}
                  </>
                );
              })()}
              {nextActiveUnlockGearLv !== null && (
                <div
                  key="active-next-locked"
                  data-testid="active-slot-next-locked"
                  className="min-w-0 min-h-[44px] sm:h-[48px] sm:max-h-[48px] rounded-md border border-dashed border-slate-800/80 bg-[#070B12]/70 px-2.5 py-1 flex items-center justify-center text-slate-500 text-[10px] font-mono-nums text-center gap-1"
                >
                  <Lock className="w-3 h-3 text-slate-600 shrink-0" />
                  <span className="truncate">
                    {t('skill.activeSlotLocked', {
                      level: nextActiveUnlockGearLv,
                    })}
                  </span>
                </div>
              )}
            </div>
      </section>
        );
      })()}

      {/* 2. PASSIVE MODULES */}
      {passiveSkills.length > 0 && (() => {
        const lockedPassiveCount = Math.max(
          0,
          passiveSlotsCfg.max - unlockedPassiveSlots
        );
        const nextPassiveUnlockGearLv =
          lockedPassiveCount > 0
            ? getPassiveSlotUnlockGearLevel(
                unlockedPassiveSlots,
                passiveSlotsCfg
              )
            : null;
        return (
        <section className="rounded-lg border border-emerald-500/35 bg-[#0C121D]/95 p-3.5 sm:p-4 space-y-3">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 flex-nowrap">
              <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap truncate">
                  {t('skill.passivesTitle', {
                    used: activeEquippedPassives.length,
                    max: unlockedPassiveSlots,
                  })}
                </h2>
                <button
                  type="button"
                  data-testid="skill-passive-info-btn"
                  aria-expanded={passiveInfoOpen}
                  aria-label={t('skill.passivesTitle', {
                    used: activeEquippedPassives.length,
                    max: unlockedPassiveSlots,
                  })}
                  onClick={() => setPassiveInfoOpen((v) => !v)}
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 rounded inline-flex items-center justify-center text-slate-400 hover:text-amber-300 cursor-pointer shrink-0"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
              <span className="text-[11px] sm:text-xs font-mono-nums text-emerald-300 shrink-0 whitespace-nowrap">
                {activeEquippedPassives.length}/{unlockedPassiveSlots}
              </span>
            </div>
            {passiveInfoOpen && (
              <p
                data-testid="skill-passive-info-text"
                className="text-xs text-slate-400 mt-0.5"
              >
                {t('skill.passiveSlotsHint')}
              </p>
            )}
          </div>

          {/* Open Passive Slots */}
          {unlockedPassiveSlots > 0 && (
            <div
              data-testid="passive-slots-row"
              className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
            >
              {(() => {
                const filledIndices: number[] = [];
                const emptyIndices: number[] = [];
                for (let i = 0; i < unlockedPassiveSlots; i++) {
                  const sid = equippedPassives[i];
                  if (sid && getSkillById(sid, adminConfig)) {
                    filledIndices.push(i);
                  } else {
                    emptyIndices.push(i);
                  }
                }
                return (
                  <>
                    {filledIndices.map((idx) => {
                      const slotSkillId = equippedPassives[idx];
                      const slotSkill = getSkillById(slotSkillId, adminConfig)!;
                      const slotRawLv = activeGear.skillLevels[slotSkill.id] ?? 1;
                      const slotEffLv = Math.min(skillMaxLevel, slotRawLv);
                      const slotSummary = formatSkillRealSummary(
                        slotSkill,
                        slotRawLv,
                        lang,
                        adminConfig,
                        0
                      );
                      return (
                        <div
                          key={`passive-filled-${slotSkill.id}`}
                          data-testid={`passive-slot-${idx}`}
                          title={slotSummary.tooltipText}
                          onClick={() => setMobileSkillId(slotSkill.id)}
                          className="min-h-[52px] sm:min-h-0 sm:h-[48px] sm:max-h-[48px] sm:min-w-[140px] sm:max-w-[220px] rounded-md border border-emerald-500/60 bg-[#08120F] px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer hover:bg-[#0D1A16] transition-colors"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-6 h-6 rounded bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
                              <SkillIcon icon={slotSkill.icon} className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="text-[11px] font-bold text-slate-100 truncate">
                                {getSkillName(slotSkill, lang)}
                              </div>
                              <div className="text-[10px] font-mono-nums text-emerald-300 truncate">
                                Lv.{slotEffLv} · P#{idx + 1}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnequipPassive(slotSkill.id);
                            }}
                            title={t('skill.passiveUnequipBtn')}
                            className="w-6 h-6 sm:w-5 sm:h-5 rounded bg-slate-800 hover:bg-red-500/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                    {/* Phone: collapse empty passive slots into one tile */}
                    {emptyIndices.length > 0 && (
                      <button
                        type="button"
                        data-testid="passive-slots-empty-collapsed"
                        onClick={() => scrollToBestSkill('passive')}
                        className="sm:hidden min-h-[44px] rounded-md border border-dashed border-emerald-500/35 bg-[#08120F]/60 px-3 py-2 flex items-center justify-center text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        {t('skill.emptySlotsCollapsed', {
                          count: emptyIndices.length,
                        })}
                      </button>
                    )}
                    {/* PC: compact <=48px empty passive slot tiles */}
                    {emptyIndices.map((idx) => (
                      <button
                        key={`passive-empty-${idx}`}
                        type="button"
                        data-testid={`passive-slot-${idx}`}
                        onClick={() => scrollToBestSkill('passive')}
                        className="hidden sm:flex min-w-[78px] h-[48px] max-h-[48px] rounded-md border border-dashed border-emerald-500/30 bg-[#08120F]/60 px-2.5 flex-col items-center justify-center text-slate-500 hover:text-emerald-200 hover:border-emerald-400/50 text-[10px] cursor-pointer"
                      >
                        <span className="font-mono-nums">P#{idx + 1}</span>
                        <span>{t('skill.passiveSlotEmpty')}</span>
                      </button>
                    ))}
                  </>
                );
              })()}
            </div>
          )}

          {/* One-line locked passive slots summary */}
          {lockedPassiveCount > 0 && (
            <div
              data-testid="passive-slots-locked-summary"
              className="flex items-center gap-1.5 rounded-md border border-dashed border-slate-800/80 bg-[#070B12]/70 px-3 py-1.5 text-xs text-slate-400 font-mono-nums"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>
                {nextPassiveUnlockGearLv !== null
                  ? t('skill.passiveLockedSummary', {
                      count: lockedPassiveCount,
                      level: nextPassiveUnlockGearLv,
                    })
                  : t('skill.passiveLockedSummaryNone', {
                      count: lockedPassiveCount,
                    })}
              </span>
            </div>
          )}

          {/* Compact Passive Skill Rows (2 cols PC / 1 col phone) with inline actions */}
          <div ref={passiveListRef} className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {passiveSkills.map((skill) => {
              const currentLv = activeGear.skillLevels[skill.id] ?? 0;
              const effectiveLv =
                currentLv >= 1 ? Math.min(skillMaxLevel, currentLv) : 0;
              const isLearned = currentLv >= 1;
              const tier = getSkillTier(skill, activeGear.classId, adminConfig);
              const isEquippedInActiveSlot = activeEquippedPassives.includes(
                skill.id
              );
              const isEquippedInOverflowSlot =
                !isEquippedInActiveSlot && equippedPassives.includes(skill.id);
              const summary = formatSkillRealSummary(
                skill,
                currentLv,
                lang,
                adminConfig,
                0
              );
              const actions = renderSkillRowActions(skill, 'passive');

              return (
                <div
                  key={skill.id}
                  className={`w-full min-h-[60px] rounded-md border px-3 py-2 flex ${
                    actions.hasTwoActions
                      ? 'flex-col sm:flex-row sm:items-center'
                      : 'items-center'
                  } justify-between gap-2 transition-colors ${
                    isEquippedInActiveSlot
                      ? 'border-emerald-500/60 bg-[#08120F] hover:bg-[#0D1A16]'
                      : isLearned
                      ? 'border-emerald-500/25 bg-[#0A111A] hover:bg-[#0E1723]'
                      : 'border-slate-800 bg-[#080C14]/80 hover:bg-slate-900/80 opacity-90'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`skill-row-${skill.id}`}
                    title={summary.tooltipText}
                    onClick={() => setMobileSkillId(skill.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 flex items-center justify-center shrink-0">
                      <SkillIcon icon={skill.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        <span className="text-sm font-bold text-slate-100 leading-tight line-clamp-2">
                          {getSkillName(skill, lang)}
                        </span>
                        <span
                          data-testid={`skill-tier-badge-${skill.id}`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${getTierBadgeStyle(
                            tier
                          )}`}
                        >
                          {t(`skill.tier.${tier}`)}
                        </span>
                        {isEquippedInActiveSlot && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                            {t('skill.passiveSlotActive')}
                          </span>
                        )}
                        {isEquippedInOverflowSlot && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                            {t('skill.passiveOverCapTag')}
                          </span>
                        )}
                        {isLearned &&
                          !isEquippedInActiveSlot &&
                          !isEquippedInOverflowSlot && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                              {t('skill.passiveUnequippedTag')}
                            </span>
                          )}
                      </div>
                      <div className="text-[11px] font-mono-nums text-emerald-300 truncate">
                        {isLearned
                          ? t('skill.levelLabel', {
                              level: effectiveLv,
                              max: skillMaxLevel,
                            })
                          : t('skill.notLearned')}
                      </div>
                      <SkillSummaryInline
                        summary={summary}
                        mods={adminConfig.iconCatalogMods}
                        compact
                      />
                    </div>
                  </button>
                  {actions.node}
                </div>
              );
            })}
          </div>
        </section>
        );
      })()}

      {/* 3. ACTIVE SKILL CATALOG */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap truncate">
            {t('skill.catalogTitle', { gear: activeGearName })}
          </h2>

          <div
            data-testid="skill-filter-tabs"
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
          >
            {(
              [
                {
                  id: 'all',
                  label: t('skill.filterAll', {
                    count: activeCatalogSkills.length,
                  }),
                  icon: <ClassIcon classId="all" className="w-3.5 h-3.5 shrink-0" />,
                },
                {
                  id: 'class',
                  label: t('skill.filterClass', {
                    className: activeGearName,
                    count: classOnlyCount,
                  }),
                  icon: (
                    <ClassIcon
                      classId={activeGear.classId}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                  ),
                },
                {
                  id: 'general',
                  label: t('skill.filterGeneral', { count: generalCount }),
                  icon: (
                    <ClassIcon classId="general" className="w-3.5 h-3.5 shrink-0" />
                  ),
                },
                {
                  id: 'special_elite',
                  label: t('skill.filterSpecialElite', {
                    count: specialEliteCount,
                  }),
                  icon: (
                    <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ),
                },
              ] as Array<{ id: SkillFilter; label: string; icon: ReactNode }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`skill-filter-tab-${opt.id}`}
                onClick={() => setFilter(opt.id)}
                className={`min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-lg md:rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  filter === opt.id
                    ? 'bg-slate-800 border-amber-400/80 text-slate-50'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Unified Compact Skill Shop Rows (2 cols PC / 1 col phone) with inline actions */}
        <div ref={activeListRef} className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {filteredActiveSkills.map((skill) => {
            const currentLv = activeGear.skillLevels[skill.id] ?? 0;
            const effectiveLv =
              currentLv >= 1 ? Math.min(skillMaxLevel, currentLv) : 0;
            const isLearned = currentLv >= 1;
            const nextLv = Math.min(skillMaxLevel, currentLv + 1);
            const reqGearLv = getRequiredGearLevelForSkillLevel(
              skill,
              nextLv,
              skillMaxLevel
            );
            const isEquipped = activeGear.equippedSkillBar.includes(skill.id);
            const tier = getSkillTier(skill, activeGear.classId, adminConfig);
            const requiredCardId =
              tier === 'card' ? getSkillCardId(skill) : undefined;
            const hasCard = Boolean(
              requiredCardId && pilot.ownedOpeningCards.includes(requiredCardId)
            );
            const needsCard = Boolean(requiredCardId && !hasCard);
            const isLevelLocked = activeGear.level < reqGearLv;
            const isGreyedOut = !isLearned && (needsCard || isLevelLocked);
            const spCost = getEffectiveSpCost(skill, activeGear, adminConfig);
            const effCd = getEffectiveSkillCooldown(
              skill,
              activeHealCooldownReduction
            );
            const summary = formatSkillRealSummary(
              skill,
              currentLv,
              lang,
              adminConfig,
              spCost,
              effCd
            );
            const actions = renderSkillRowActions(skill, 'active');

            return (
              <div
                key={skill.id}
                className={`w-full min-h-[64px] rounded-lg border px-3 py-2.5 flex ${
                  actions.hasTwoActions
                    ? 'flex-col sm:flex-row sm:items-center'
                    : 'items-center'
                } justify-between gap-2 transition-colors ${
                  isEquipped
                    ? 'border-amber-400/70 bg-[#0D1524] hover:bg-[#111C30]'
                    : isGreyedOut
                    ? 'border-slate-800/80 bg-[#080B12]/75 hover:bg-slate-900/70 opacity-90'
                    : 'border-slate-800 bg-[#0C121D]/95 hover:bg-[#111927]'
                }`}
              >
                <button
                  type="button"
                  data-testid={`skill-row-${skill.id}`}
                  title={summary.tooltipText}
                  onClick={() => setMobileSkillId(skill.id)}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      isGreyedOut
                        ? 'border-slate-800 bg-slate-900 text-slate-500'
                        : skill.category === 'elite'
                        ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                        : skill.category === 'special'
                        ? 'border-purple-400/60 bg-purple-500/15 text-purple-300'
                        : 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                    }`}
                  >
                    {isGreyedOut ? (
                      <Lock className="w-4 h-4" />
                    ) : (
                      <SkillIcon icon={skill.icon} className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                      <span className="text-sm font-bold text-slate-100 leading-tight line-clamp-2">
                        {getSkillName(skill, lang)}
                      </span>
                      <span
                        data-testid={`skill-tier-badge-${skill.id}`}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${getTierBadgeStyle(
                          tier
                        )}`}
                      >
                        {t(`skill.tier.${tier}`)}
                      </span>
                      {isEquipped && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold shrink-0">
                          {t('skill.equippedBtn')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-nums text-slate-400 truncate">
                      {getSkillCategoryLabel(lang, skill.category)} · {spCost} SP ·{' '}
                      {isLearned ? `Lv.${effectiveLv}/${skillMaxLevel}` : t('skill.notLearned')}
                    </div>
                    <SkillSummaryInline
                      summary={summary}
                      mods={adminConfig.iconCatalogMods}
                      compact
                    />
                  </div>
                </button>
                {actions.node}
              </div>
            );
          })}
        </div>
      </section>

      {/* Skill Detail Dialog (all sizes) */}
      <BottomSheet
        open={Boolean(mobileSelectedSkill)}
        onClose={() => setMobileSkillId(null)}
        testId="skill-detail-dialog"
          title={
            mobileSelectedSkill
              ? getSkillName(mobileSelectedSkill, lang)
              : ''
          }
          subtitle={
            mobileSelectedSkill
              ? `${getSkillCategoryLabel(
                  lang,
                  mobileSelectedSkill.category
                )} · ${getEffectiveSpCost(
                  mobileSelectedSkill,
                  activeGear,
                  adminConfig
                )} SP`
              : undefined
          }
        >
          {mobileSelectedSkill && (() => {
            const skill = mobileSelectedSkill;
            const currentLv = activeGear.skillLevels[skill.id] ?? 0;
            const effectiveLv =
              currentLv >= 1 ? Math.min(skillMaxLevel, currentLv) : 0;
            const isLearned = currentLv >= 1;
            const isMax = currentLv >= skillMaxLevel;
            const nextLv = Math.min(skillMaxLevel, currentLv + 1);
            const reqGearLv = getRequiredGearLevelForSkillLevel(
              skill,
              nextLv,
              skillMaxLevel
            );
            const cost = getSkillLearnOrUpgradeCost(skill, nextLv);
            const tier = getSkillTier(skill, activeGear.classId, adminConfig);
            const wpCost =
              tier === 'wp'
                ? getSkillWpLearnOrUpgradeCost(skill, nextLv, adminConfig)
                : 0;
            const learnVal = validateLearnOrUpgradeSkill(
              pilot,
              activeGear.classId,
              skill.id,
              adminConfig
            );
            const isEquipped = activeGear.equippedSkillBar.includes(skill.id);
            const equipVal = validateEquipSkillOnBar(activeGear, skill.id, adminConfig);
            const isPassiveEquipped = equippedPassives.includes(skill.id);
            const passiveEquipVal = validateEquipPassiveSkill(
              activeGear,
              skill.id,
              adminConfig
            );
            const requiredCardId =
              tier === 'card' ? getSkillCardId(skill) : undefined;
            const hasCard = Boolean(
              requiredCardId && pilot.ownedOpeningCards.includes(requiredCardId)
            );
            const needsCard = Boolean(requiredCardId && !hasCard);
            const isLevelLocked = activeGear.level < reqGearLv;
            const spCost = getEffectiveSpCost(skill, activeGear, adminConfig);
            const effCd = getEffectiveSkillCooldown(
              skill,
              activeHealCooldownReduction
            );
            const summary = formatSkillRealSummary(
              skill,
              currentLv,
              lang,
              adminConfig,
              spCost,
              effCd
            );

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold border ${getTierBadgeStyle(
                      tier
                    )}`}
                  >
                    {t(`skill.tier.${tier}`)}
                  </span>
                  {hasCard && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSkillId(null);
                        setCardDialogSkillId(skill.id);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('skill.cardOwned')}</span>
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-200 leading-relaxed">
                  {getSkillDesc(skill, lang)}
                </p>

                <SkillSummaryInline
                  summary={summary}
                  mods={adminConfig.iconCatalogMods}
                />

                <div className="grid grid-cols-2 gap-2 text-xs font-mono-nums">
                  <div className="rounded-lg border border-slate-800 bg-[#080C14] p-2.5">
                    <div className="text-slate-400">{t('skill.targeting')}</div>
                    <div className="text-slate-100 font-semibold mt-0.5">
                      {summary.targetText} · {summary.cooldownText}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#080C14] p-2.5">
                    <div className="text-slate-400">{t('common.level')}</div>
                    <div className="text-sky-300 font-semibold mt-0.5">
                      {isLearned
                        ? t('skill.levelLabel', {
                            level: effectiveLv,
                            max: skillMaxLevel,
                          })
                        : t('skill.notLearned')}
                    </div>
                  </div>
                </div>

                {!isMax && (needsCard || isLevelLocked) && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {isLevelLocked && (
                      <span className="px-2.5 py-1 rounded bg-red-500/10 border border-red-500/30 text-red-300 font-mono-nums">
                        {t('common.reqLevel', { level: reqGearLv })}
                      </span>
                    )}
                    {needsCard && (
                      <span className="px-2.5 py-1 rounded bg-pink-500/15 border border-pink-500/40 text-pink-200 inline-flex items-center gap-1">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {t('skill.needSpecificCard', {
                            name: getSkillName(skill, lang),
                          })}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
                  {isMax ? (
                    <div className="text-center py-2 text-sm font-bold text-emerald-400">
                      {t('skill.maxLevel', { max: skillMaxLevel })}
                    </div>
                  ) : needsCard ? (
                    isCardInWpShopStock(
                      requiredCardId,
                      cardShopStockWp,
                      adminConfig
                    ) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSkillId(null);
                          openWarPointShop();
                        }}
                        className="w-full min-h-[48px] px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm cursor-pointer"
                      >
                        {t('skill.getCardInWpShop')}
                      </button>
                    ) : (
                      <div className="text-center py-2 text-xs text-slate-400">
                        {t('skill.cardNotInWpShop')}
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!learnVal.ok}
                      onClick={() => handleLearnOrUpgrade(skill)}
                      className={`w-full min-h-[48px] px-4 rounded-lg font-bold text-sm cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed ${
                        tier === 'wp'
                          ? 'bg-purple-500 hover:bg-purple-400 text-white'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {tier === 'wp'
                        ? isLearned
                          ? t('skill.upgradeWpBtn', {
                              next: nextLv,
                              cost: formatNumber(lang, wpCost),
                            })
                          : t('skill.learnWpBtn', {
                              cost: formatNumber(lang, wpCost),
                            })
                        : isLearned
                        ? t('skill.upgradeBtn', {
                            next: nextLv,
                            cost: formatNumber(lang, cost),
                          })
                        : t('skill.learnBtn', { cost: formatNumber(lang, cost) })}
                    </button>
                  )}

                  {skill.category !== 'passive' &&
                    isLearned &&
                    (isEquipped ? (
                      <button
                        type="button"
                        onClick={() => handleUnequip(skill.id)}
                        className="w-full min-h-[48px] px-4 rounded-lg border border-red-500/50 bg-red-500/15 text-red-200 font-semibold text-sm cursor-pointer"
                      >
                        {t('skill.unequipBtn')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!equipVal.ok}
                        onClick={() => handleEquip(skill)}
                        className="w-full min-h-[48px] px-4 rounded-lg border border-sky-500/50 bg-sky-500/15 disabled:bg-slate-900 disabled:text-slate-500 text-sky-200 font-semibold text-sm cursor-pointer"
                      >
                        {equipVal.reason === 'bar_full'
                          ? t('skill.barFull', {
                              used: activeGear.equippedSkillBar.length,
                              max: getUnlockedActiveSlots(
                                activeGear.level,
                                adminConfig.activeSlots
                              ),
                            })
                          : t('skill.equipBtn')}
                      </button>
                    ))}

                  {skill.category === 'passive' &&
                    isLearned &&
                    (isPassiveEquipped ? (
                      <button
                        type="button"
                        onClick={() => handleUnequipPassive(skill.id)}
                        className="w-full min-h-[48px] px-4 rounded-lg border border-red-500/50 bg-red-500/15 text-red-200 font-semibold text-sm cursor-pointer"
                      >
                        {t('skill.passiveUnequipBtn')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!passiveEquipVal.ok}
                        onClick={() => handleEquipPassive(skill)}
                        className="w-full min-h-[48px] px-4 rounded-lg border border-emerald-500/50 bg-emerald-500/15 disabled:bg-slate-900 disabled:text-slate-500 text-emerald-200 font-semibold text-sm cursor-pointer"
                      >
                        {passiveEquipVal.reason === 'passive_slots_full'
                          ? t('skill.passiveSlotsFull', {
                              used: equippedPassives.length,
                              max: unlockedPassiveSlots,
                            })
                          : t('skill.passiveEquipBtn')}
                      </button>
                    ))}
                </div>
              </div>
            );
          })()}
        </BottomSheet>

      {/* Skill Card Detail Dialog */}
      <BottomSheet
        open={Boolean(cardDialogSkill)}
        onClose={() => setCardDialogSkillId(null)}
        testId="skill-card-detail-dialog"
        title={
          cardDialogSkill
            ? t('skill.cardDialogTitle', {
                skill: getSkillName(cardDialogSkill, lang),
              })
            : ''
        }
        subtitle={
          cardDialogSkill
            ? (() => {
                const targetClassId =
                  cardDialogSkill.classScope === 'general'
                    ? activeGear.classId
                    : cardDialogSkill.classScope;
                const targetGear = pilot.gears[targetClassId] ?? activeGear;
                const spCost = getEffectiveSpCost(
                  cardDialogSkill,
                  targetGear,
                  adminConfig
                );
                const effCd = getEffectiveSkillCooldown(
                  cardDialogSkill,
                  getGearPassiveBonuses(targetGear, adminConfig).healCooldownTurns
                );
                const cdText = cardDialogSkill.oncePerBattle
                  ? t('skill.oncePerBattle')
                  : cardDialogSkill.isToggle
                  ? t('skill.toggleTag')
                  : effCd > 0
                  ? t('skill.cooldown', { turns: effCd })
                  : t('skill.noCooldown');
                return `${getClassName(lang, targetClassId)} · ${getSkillCategoryLabel(
                  lang,
                  cardDialogSkill.category
                )} · ${spCost} SP · ${cdText}`;
              })()
            : undefined
        }
        footer={
          cardDialogSkill
            ? (() => {
                const skill = cardDialogSkill;
                const targetClassId =
                  skill.classScope === 'general'
                    ? activeGear.classId
                    : skill.classScope;
                const currentLv = activeGear.skillLevels[skill.id] ?? 0;
                const isSameClassOrGeneral =
                  skill.classScope === 'general' ||
                  skill.classScope === activeGear.classId;
                const learnVal = validateLearnOrUpgradeSkill(
                  pilot,
                  activeGear.classId,
                  skill.id,
                  adminConfig
                );
                const tier = getSkillTier(skill, targetClassId, adminConfig);
                const lv1CreditCost = getSkillLearnOrUpgradeCost(skill, 1);
                const lv1WpCost =
                  tier === 'wp'
                    ? getSkillWpLearnOrUpgradeCost(skill, 1, adminConfig)
                    : 0;
                return (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {isSameClassOrGeneral && currentLv === 0 ? (
                      <button
                        type="button"
                        data-testid="skill-card-dialog-learn-btn"
                        disabled={!learnVal.ok}
                        onClick={() => {
                          handleLearnOrUpgrade(skill);
                          setCardDialogSkillId(null);
                        }}
                        className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>
                          {t('skill.cardDialogLearnBtn')} (
                          {tier === 'wp'
                            ? `${formatNumber(lang, lv1WpCost)} WP`
                            : `${formatNumber(lang, lv1CreditCost)} CR`}
                          )
                        </span>
                      </button>
                    ) : isSameClassOrGeneral && currentLv >= 1 ? (
                      <span
                        data-testid="skill-card-dialog-learned-badge"
                        className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 font-semibold text-xs inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {t('skill.cardDialogAlreadyLearned', {
                            level: Math.min(skillMaxLevel, currentLv),
                          })}
                        </span>
                      </span>
                    ) : null}

                    <button
                      type="button"
                      data-testid="skill-card-dialog-close-btn"
                      onClick={() => setCardDialogSkillId(null)}
                      className="h-9 px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
                    >
                      {t('common.close')}
                    </button>
                  </div>
                );
              })()
            : undefined
        }
      >
        {cardDialogSkill &&
          (() => {
            const skill = cardDialogSkill;
            const targetClassId =
              skill.classScope === 'general'
                ? activeGear.classId
                : skill.classScope;
            const targetGear = pilot.gears[targetClassId] ?? activeGear;
            const tier = getSkillTier(skill, targetClassId, adminConfig);
            const cardObj = getOpeningCardById(
              getSkillCardId(skill),
              adminConfig
            );
            const cardPriceWp = cardObj
              ? getSkillCardPrice(cardObj, adminConfig)
              : null;
            const spCost = getEffectiveSpCost(skill, targetGear, adminConfig);
            const effCd = getEffectiveSkillCooldown(
              skill,
              getGearPassiveBonuses(targetGear, adminConfig).healCooldownTurns
            );
            const lv1Summary = formatSkillRealSummary(
              skill,
              1,
              lang,
              adminConfig,
              spCost,
              effCd
            );
            const maxSummary = formatSkillRealSummary(
              skill,
              skillMaxLevel,
              lang,
              adminConfig,
              spCost,
              effCd
            );

            return (
              <div className="space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-md border border-pink-500/40 bg-pink-500/10 text-pink-300 flex items-center justify-center shrink-0">
                    <SkillIcon icon={skill.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {getSkillDesc(skill, lang)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-slate-400">
                        {t('skill.cardDialogTier')}:
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold border ${getTierBadgeStyle(
                          tier
                        )}`}
                      >
                        {t(`skill.tier.${tier}`)}
                      </span>
                      {cardPriceWp !== null && (
                        <>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-400">
                            {t('skill.cardDialogPrice')}:
                          </span>
                          <span className="font-mono-nums font-bold text-purple-300">
                            {formatNumber(lang, cardPriceWp)} WP
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5" data-testid="skill-card-dialog-lv1">
                  <div className="text-xs font-bold text-sky-300">
                    {t('skill.cardDialogLv1')}
                  </div>
                  <SkillSummaryInline
                    summary={lv1Summary}
                    mods={adminConfig.iconCatalogMods}
                    compact
                  />
                </div>

                <div className="space-y-1.5" data-testid="skill-card-dialog-max">
                  <div className="text-xs font-bold text-amber-300">
                    {t('skill.cardDialogMax', { max: skillMaxLevel })}
                  </div>
                  <SkillSummaryInline
                    summary={maxSummary}
                    mods={adminConfig.iconCatalogMods}
                    compact
                  />
                </div>
              </div>
            );
          })()}
      </BottomSheet>
      </div>
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          data-testid="skill-toast"
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-5 z-[60] w-[min(92vw,28rem)]"
        >
          <div className="pointer-events-auto rounded-lg border border-emerald-500/55 bg-[#081512]/95 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-medium text-emerald-100">
            <span className="min-w-0 leading-snug">{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label={t('common.close')}
              className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
