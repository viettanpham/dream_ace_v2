import {
  getOpeningCardsList,
  getSkillById,
  getSkillCardPrice,
} from '../data/skills';
import type {
  AdminConfig,
  CardShopChestKind,
  CardShopChestsConfig,
  CardShopConfig,
  CardShopKindConfig,
  ConsumableItem,
  OpeningCardDefinition,
  SkillDefinition,
} from '../types/game';
import {
  MAX_SUPPLY_STACK_CAP,
  MIN_SUPPLY_STACK_CAP,
  SUPPLY_STACK_CAP,
} from './supplies';

export const DEFAULT_CARD_SHOP_KIND_CONFIG: CardShopKindConfig = {
  baseRatePct: 10,
  stepPct: 1.5,
  stepLevels: 10,
  minRatePct: 1,
};

export const DEFAULT_CARD_SHOP_CHESTS_CONFIG: CardShopChestsConfig = {
  enabled: true,
  factor: 0.5,
  priceMult: 1,
};

export const DEFAULT_CARD_SHOP_CONFIG: CardShopConfig = {
  enabled: true,
  active: { ...DEFAULT_CARD_SHOP_KIND_CONFIG },
  passive: { ...DEFAULT_CARD_SHOP_KIND_CONFIG },
  chests: { ...DEFAULT_CARD_SHOP_CHESTS_CONFIG },
};

export const SKILL_CHEST_KINDS: readonly CardShopChestKind[] = [
  'active',
  'passive',
];

export function getSkillChestConsumableKind(
  kind: CardShopChestKind
): 'skill_chest_active' | 'skill_chest_passive' {
  return kind === 'active' ? 'skill_chest_active' : 'skill_chest_passive';
}

export function getSkillChestStackId(kind: CardShopChestKind): string {
  return kind === 'active'
    ? 'skill_chest_active_stack'
    : 'skill_chest_passive_stack';
}

export function getChestKindFromConsumable(
  kind: ConsumableItem['kind']
): CardShopChestKind | null {
  if (kind === 'skill_chest_active') return 'active';
  if (kind === 'skill_chest_passive') return 'passive';
  return null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function sanitizeCardShopKindConfig(
  raw: unknown,
  def: CardShopKindConfig = DEFAULT_CARD_SHOP_KIND_CONFIG
): CardShopKindConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const rawBase =
    typeof obj.baseRatePct === 'number'
      ? obj.baseRatePct
      : Number(obj.baseRatePct);
  const baseRatePct = Number.isFinite(rawBase)
    ? round2(Math.max(0, Math.min(100, rawBase)))
    : def.baseRatePct;

  const rawStep =
    typeof obj.stepPct === 'number' ? obj.stepPct : Number(obj.stepPct);
  const stepPct = Number.isFinite(rawStep)
    ? round2(Math.max(0, rawStep))
    : def.stepPct;

  const rawStepLevels =
    typeof obj.stepLevels === 'number'
      ? obj.stepLevels
      : Number(obj.stepLevels);
  const stepLevels = Number.isFinite(rawStepLevels)
    ? Math.max(1, Math.round(rawStepLevels))
    : def.stepLevels;

  const rawMin =
    typeof obj.minRatePct === 'number'
      ? obj.minRatePct
      : Number(obj.minRatePct);
  const minRatePct = Number.isFinite(rawMin)
    ? round2(Math.max(0, Math.min(baseRatePct, rawMin)))
    : Math.min(baseRatePct, def.minRatePct);

  return {
    baseRatePct,
    stepPct,
    stepLevels,
    minRatePct,
  };
}

function sanitizeCardShopChestsConfig(
  raw: unknown,
  def: CardShopChestsConfig = DEFAULT_CARD_SHOP_CHESTS_CONFIG
): CardShopChestsConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const rawFactor =
    typeof obj.factor === 'number' ? obj.factor : Number(obj.factor);
  const factor =
    typeof obj.factor === 'number' ||
    (typeof obj.factor === 'string' && obj.factor.trim() !== '')
      ? Number.isFinite(rawFactor)
        ? Math.max(0, rawFactor)
        : def.factor
      : def.factor;

  const rawPriceMult =
    typeof obj.priceMult === 'number' ? obj.priceMult : Number(obj.priceMult);
  const priceMult =
    typeof obj.priceMult === 'number' ||
    (typeof obj.priceMult === 'string' && obj.priceMult.trim() !== '')
      ? Number.isFinite(rawPriceMult)
        ? Math.max(0, rawPriceMult)
        : def.priceMult
      : def.priceMult;

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : def.enabled,
    factor,
    priceMult,
  };
}

export function cloneCardShopConfig(
  cfg: CardShopConfig = DEFAULT_CARD_SHOP_CONFIG
): CardShopConfig {
  return {
    enabled: Boolean(cfg.enabled),
    active: { ...cfg.active },
    passive: { ...cfg.passive },
    chests: {
      ...(cfg.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG),
    },
  };
}

export function sanitizeCardShopConfig(raw: unknown): CardShopConfig {
  const def = DEFAULT_CARD_SHOP_CONFIG;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneCardShopConfig(def);
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : def.enabled,
    active: sanitizeCardShopKindConfig(obj.active, def.active),
    passive: sanitizeCardShopKindConfig(obj.passive, def.passive),
    chests: sanitizeCardShopChestsConfig(
      obj.chests,
      def.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG
    ),
  };
}

export function resolveCardShopConfig(
  cfgOrAdmin?: CardShopConfig | Pick<AdminConfig, 'cardShop'> | null
): CardShopConfig {
  if (!cfgOrAdmin) return cloneCardShopConfig(DEFAULT_CARD_SHOP_CONFIG);
  if ('cardShop' in cfgOrAdmin) {
    return sanitizeCardShopConfig(cfgOrAdmin.cardShop);
  }
  if (
    'active' in cfgOrAdmin ||
    'passive' in cfgOrAdmin ||
    'enabled' in cfgOrAdmin ||
    'chests' in cfgOrAdmin
  ) {
    return sanitizeCardShopConfig(cfgOrAdmin);
  }
  return cloneCardShopConfig(DEFAULT_CARD_SHOP_CONFIG);
}

/**
 * Chance (%) for an unowned opening card to appear in the WP shop per roll:
 * clamp(baseRatePct - stepPct * floor(skill.unlockLevel / stepLevels), minRatePct, baseRatePct)
 */
export function getCardAppearRate(
  skill: Pick<SkillDefinition, 'unlockLevel'>,
  kindCfg: CardShopKindConfig
): number {
  const safeKind = sanitizeCardShopKindConfig(kindCfg);
  const unlockLv = Number.isFinite(skill.unlockLevel)
    ? Math.max(0, skill.unlockLevel)
    : 0;
  const steps = Math.floor(unlockLv / safeKind.stepLevels);
  const raw = safeKind.baseRatePct - safeKind.stepPct * steps;
  const clamped = Math.max(
    safeKind.minRatePct,
    Math.min(safeKind.baseRatePct, raw)
  );
  return Number(clamped.toFixed(4));
}

export function isOpeningCardOfChestKind(
  card: OpeningCardDefinition,
  kind: CardShopChestKind,
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods'> | null
): boolean {
  const skill = getSkillById(card.skillId, adminConfig);
  if (!skill) return false;
  return kind === 'passive'
    ? skill.category === 'passive'
    : skill.category !== 'passive';
}

export function getSkillCardChestCandidates(
  kind: CardShopChestKind,
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods'> | null
): OpeningCardDefinition[] {
  const ownedSet = new Set(ownedCardIds);
  return getOpeningCardsList(adminConfig).filter(
    (card) =>
      !ownedSet.has(card.id) &&
      isOpeningCardOfChestKind(card, kind, adminConfig)
  );
}

/**
 * Picks one unowned skill card of the requested chest kind weighted by getCardAppearRate.
 * Returns null if all opening cards of that kind are already owned.
 */
export function rollSkillCardFromChest(
  kind: CardShopChestKind,
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null,
  rng: () => number = Math.random
): string | null {
  const candidates = getSkillCardChestCandidates(kind, ownedCardIds, adminConfig);
  if (candidates.length === 0) return null;

  const cfg = resolveCardShopConfig(adminConfig);
  const kindCfg = kind === 'passive' ? cfg.passive : cfg.active;

  const weights = candidates.map((card) => {
    const skill = getSkillById(card.skillId, adminConfig);
    return skill ? Math.max(0, getCardAppearRate(skill, kindCfg)) : 0;
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  if (totalWeight <= 0) {
    const idx = Math.min(
      candidates.length - 1,
      Math.max(0, Math.floor(rng() * candidates.length))
    );
    return candidates[idx].id;
  }

  let threshold = Math.max(0, Math.min(totalWeight - Number.EPSILON, rng() * totalWeight));
  for (let i = 0; i < candidates.length; i += 1) {
    const w = weights[i];
    if (w <= 0) continue;
    if (threshold < w) {
      return candidates[i].id;
    }
    threshold -= w;
  }
  return candidates[candidates.length - 1].id;
}

export function getSkillCardChestOwnedCount(
  consumables: readonly ConsumableItem[] | undefined | null,
  kind: CardShopChestKind
): number {
  const targetKind = getSkillChestConsumableKind(kind);
  return (consumables ?? []).reduce(
    (sum, c) =>
      c.kind === targetKind
        ? sum + Math.max(0, Math.floor(c.quantity))
        : sum,
    0
  );
}

/**
 * Pure helper to grant skill card chests into PilotAccount.consumables,
 * stacking one entry per kind up to stackCap.
 */
export function grantSkillCardChest(
  consumables: readonly ConsumableItem[],
  kind: CardShopChestKind,
  qty: number,
  cap: number = SUPPLY_STACK_CAP
): ConsumableItem[] {
  const safeAdd = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
  if (safeAdd <= 0) {
    return [...consumables];
  }
  const stackCap = Number.isFinite(cap)
    ? Math.max(MIN_SUPPLY_STACK_CAP, Math.min(MAX_SUPPLY_STACK_CAP, Math.round(cap)))
    : SUPPLY_STACK_CAP;
  const targetKind = getSkillChestConsumableKind(kind);
  const stackId = getSkillChestStackId(kind);

  let prevOwned = 0;
  let firstIdx = -1;
  consumables.forEach((c, idx) => {
    if (c.kind === targetKind) {
      if (firstIdx === -1) firstIdx = idx;
      prevOwned += Math.max(0, Math.floor(c.quantity));
    }
  });

  const nextQty = Math.min(stackCap, prevOwned + safeAdd);
  if (nextQty <= 0) {
    return [...consumables];
  }

  if (firstIdx >= 0) {
    return consumables
      .map((c, idx) =>
        idx === firstIdx
          ? { ...c, id: stackId, kind: targetKind, quantity: nextQty }
          : c
      )
      .filter((c, idx) => idx === firstIdx || c.kind !== targetKind);
  }

  return [
    ...consumables,
    {
      id: stackId,
      kind: targetKind,
      quantity: nextQty,
    },
  ];
}

export function getSkillCardChestChancePct(
  kind: CardShopChestKind,
  adminConfig?: Pick<AdminConfig, 'cardShop'> | CardShopConfig | null
): number {
  const cfg = resolveCardShopConfig(adminConfig);
  const chestsCfg = cfg.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG;
  if (!chestsCfg.enabled) return 0;
  const baseRatePct =
    kind === 'passive' ? cfg.passive.baseRatePct : cfg.active.baseRatePct;
  return Number(
    Math.min(100, Math.max(0, baseRatePct * chestsCfg.factor)).toFixed(4)
  );
}

export function getSkillCardChestPriceStats(
  kind: CardShopChestKind,
  adminConfig?: Pick<
    AdminConfig,
    'skillTiers' | 'skillMods' | 'skillCardPriceMult' | 'priceOverrides' | 'cardShop'
  > | null
): { count: number; avgPrice: number; priceWp: number } {
  const cfg = resolveCardShopConfig(adminConfig);
  const chestsCfg = cfg.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG;
  const cardsOfKind = getOpeningCardsList(adminConfig).filter((card) =>
    isOpeningCardOfChestKind(card, kind, adminConfig)
  );
  if (cardsOfKind.length === 0) {
    return { count: 0, avgPrice: 0, priceWp: 1 };
  }
  const sum = cardsOfKind.reduce(
    (acc, card) => acc + getSkillCardPrice(card, adminConfig),
    0
  );
  const avgPrice = sum / cardsOfKind.length;
  const priceWp = Math.max(1, Math.round(avgPrice * chestsCfg.priceMult));
  return {
    count: cardsOfKind.length,
    avgPrice,
    priceWp,
  };
}

export function getSkillCardChestPriceWp(
  kind: CardShopChestKind,
  adminConfig?: Pick<
    AdminConfig,
    'skillTiers' | 'skillMods' | 'skillCardPriceMult' | 'priceOverrides' | 'cardShop'
  > | null
): number {
  return getSkillCardChestPriceStats(kind, adminConfig).priceWp;
}

export function rollCardShopStock(
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null,
  rng: () => number = Math.random
): string[] {
  const cfg = resolveCardShopConfig(adminConfig);
  const ownedSet = new Set(ownedCardIds);
  const cards = getOpeningCardsList(adminConfig);
  const picked: string[] = [];

  for (const card of cards) {
    if (ownedSet.has(card.id)) continue;
    const skill = getSkillById(card.skillId, adminConfig);
    if (!skill) continue;
    const kindCfg = skill.category === 'passive' ? cfg.passive : cfg.active;
    const ratePct = getCardAppearRate(skill, kindCfg);
    if (ratePct <= 0) continue;
    if (ratePct >= 100 || rng() * 100 < ratePct) {
      picked.push(card.id);
    }
  }

  return picked;
}

export function rollCardChestStock(
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null,
  rng: () => number = Math.random
): CardShopChestKind[] {
  const cfg = resolveCardShopConfig(adminConfig);
  if (!(cfg.chests?.enabled ?? true)) return [];

  const picked: CardShopChestKind[] = [];
  for (const kind of SKILL_CHEST_KINDS) {
    if (getSkillCardChestCandidates(kind, ownedCardIds, adminConfig).length === 0) {
      continue;
    }
    const chancePct = getSkillCardChestChancePct(kind, cfg);
    if (chancePct <= 0) continue;
    if (chancePct >= 100 || rng() * 100 < chancePct) {
      picked.push(kind);
    }
  }
  return picked;
}

export function rollCardShopStocks(
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null,
  rng: () => number = Math.random
): { cardShopStockWp: string[]; cardChestStockWp: CardShopChestKind[] } {
  return {
    cardShopStockWp: rollCardShopStock(ownedCardIds, adminConfig, rng),
    cardChestStockWp: rollCardChestStock(ownedCardIds, adminConfig, rng),
  };
}

export function sanitizeCardShopStock(
  raw: unknown,
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null
): string[] {
  if (!Array.isArray(raw)) return [];
  const validIds = new Set(getOpeningCardsList(adminConfig).map((c) => c.id));
  const ownedSet = new Set(ownedCardIds);
  const seen = new Set<string>();
  const clean: string[] = [];

  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    if (!validIds.has(entry)) continue;
    if (ownedSet.has(entry) || seen.has(entry)) continue;
    seen.add(entry);
    clean.push(entry);
  }

  return clean;
}

export function sanitizeCardChestStock(
  raw: unknown,
  ownedCardIds: readonly string[],
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null
): CardShopChestKind[] {
  if (!Array.isArray(raw)) return [];
  const cfg = resolveCardShopConfig(adminConfig);
  if (!(cfg.chests?.enabled ?? true)) return [];

  const seen = new Set<CardShopChestKind>();
  const clean: CardShopChestKind[] = [];
  for (const entry of raw) {
    if (entry !== 'active' && entry !== 'passive') continue;
    if (seen.has(entry)) continue;
    if (
      getSkillCardChestCandidates(entry, ownedCardIds, adminConfig).length === 0
    ) {
      continue;
    }
    seen.add(entry);
    clean.push(entry);
  }
  return clean;
}

export function isCardInWpShopStock(
  cardId: string | undefined | null,
  cardShopStockWp: readonly string[] | undefined | null,
  adminConfig?: Pick<AdminConfig, 'cardShop'> | null
): boolean {
  if (!cardId) return false;
  const cfg = resolveCardShopConfig(adminConfig);
  if (!cfg.enabled) return true;
  if (!Array.isArray(cardShopStockWp)) return false;
  return cardShopStockWp.includes(cardId);
}

export function getExpectedCardShopStats(
  adminConfig?: Pick<AdminConfig, 'skillTiers' | 'skillMods' | 'cardShop'> | null,
  ownedCardIds: readonly string[] = []
): {
  totalCards: number;
  eligibleCards: number;
  expectedCards: number;
  expectedActive: number;
  expectedPassive: number;
} {
  const cfg = resolveCardShopConfig(adminConfig);
  const cards = getOpeningCardsList(adminConfig);
  const ownedSet = new Set(ownedCardIds);
  let eligibleCards = 0;
  let expectedActive = 0;
  let expectedPassive = 0;

  for (const card of cards) {
    if (ownedSet.has(card.id)) continue;
    const skill = getSkillById(card.skillId, adminConfig);
    if (!skill) continue;
    eligibleCards += 1;
    const isPassive = skill.category === 'passive';
    if (!cfg.enabled) {
      if (isPassive) expectedPassive += 1;
      else expectedActive += 1;
      continue;
    }
    const ratePct = getCardAppearRate(
      skill,
      isPassive ? cfg.passive : cfg.active
    );
    if (isPassive) expectedPassive += ratePct / 100;
    else expectedActive += ratePct / 100;
  }

  const expectedCards = expectedActive + expectedPassive;
  return {
    totalCards: cards.length,
    eligibleCards,
    expectedCards: Number(expectedCards.toFixed(2)),
    expectedActive: Number(expectedActive.toFixed(2)),
    expectedPassive: Number(expectedPassive.toFixed(2)),
  };
}
