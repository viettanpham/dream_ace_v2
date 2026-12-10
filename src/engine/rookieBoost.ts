import { BALANCE_CONFIG, getMaxLevel } from '../data/balance';
import { MECH_CLASS_LIST } from '../data/classes';
import type {
  AdminConfig,
  MechClassId,
  PilotAccount,
  PilotRookieBoostState,
  RookieBoostConfig,
  RookieBoostPremiumStock,
  RookieBoostShopConfig,
} from '../types/game';
import { addOwnedCard, sanitizeOwnedCards } from './starterEvent';
import { applyExpToGear, getExpForNextLevel } from './stats';
import { getWorldLevelView } from './worldLevel';
import { DEFAULT_WORLD_TIME_CONFIG } from './worldClock';

export const ROOKIE_BOOST_CARD_ID = 'card_rookie_boost';
export const ROOKIE_BOOST_MAX_AMOUNT = 999_999_999;

export const ROOKIE_BOOST_CARD_NAME = {
  vi: 'Thẻ nâng cấp tân binh (huyền thoại)',
  en: 'Rookie Boost Card (legendary)',
} as const;

export const ROOKIE_BOOST_CARD_DESC = {
  vi: 'Thẻ module chức năng hỗ trợ nâng cấp GEAR lên một cấp nhất định.',
  en: 'Functional module card that upgrades a GEAR to a target level.',
} as const;

export const ROOKIE_BOOST_BANNER_MSG = {
  vi: 'Thẻ nâng cấp tân binh (huyền thoại) đã được thêm vào hòm đồ của bạn',
  en: 'Rookie Boost Card (legendary) has been added to your bag',
} as const;

export const DEFAULT_ROOKIE_BOOST_SHOP_CONFIG: RookieBoostShopConfig = {
  enabled: true,
  chancePct: 0.5,
  priceWp: 100_000,
  priceCr: 100_000_000,
  stayMonths: 12,
  maxRefreshes: 30,
};

export const DEFAULT_ROOKIE_BOOST_CONFIG: RookieBoostConfig = {
  enabled: true,
  pct: 75,
  giftAtWorldLevel: 50,
  giftPerLowGear: 1,
  unlockGiftMinWorldLevel: 50,
  unlockGiftCount: 1,
  shop: { ...DEFAULT_ROOKIE_BOOST_SHOP_CONFIG },
};

const VALID_MECH_CLASS_IDS = new Set<string>(MECH_CLASS_LIST.map((c) => c.id));

function clampInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = ROOKIE_BOOST_MAX_AMOUNT
): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampPctFloat(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(0, Math.min(100, n));
  return Math.round(clamped * 100) / 100;
}

export function cloneRookieBoostConfig(
  cfg: RookieBoostConfig = DEFAULT_ROOKIE_BOOST_CONFIG
): RookieBoostConfig {
  return {
    enabled: Boolean(cfg.enabled),
    pct: cfg.pct,
    giftAtWorldLevel: cfg.giftAtWorldLevel,
    giftPerLowGear: cfg.giftPerLowGear,
    unlockGiftMinWorldLevel: cfg.unlockGiftMinWorldLevel,
    unlockGiftCount: cfg.unlockGiftCount,
    shop: {
      enabled: Boolean(cfg.shop.enabled),
      chancePct: cfg.shop.chancePct,
      priceWp: cfg.shop.priceWp,
      priceCr: cfg.shop.priceCr,
      stayMonths: cfg.shop.stayMonths,
      maxRefreshes: cfg.shop.maxRefreshes,
    },
  };
}

export function sanitizeRookieBoostConfig(
  raw?: Partial<RookieBoostConfig> | null
): RookieBoostConfig {
  const def = DEFAULT_ROOKIE_BOOST_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneRookieBoostConfig(def);
  }
  const rawShop =
    raw.shop && typeof raw.shop === 'object'
      ? (raw.shop as Partial<RookieBoostShopConfig>)
      : {};
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    pct: clampInt(raw.pct, def.pct, 0, 100),
    giftAtWorldLevel: clampInt(raw.giftAtWorldLevel, def.giftAtWorldLevel, 0),
    giftPerLowGear: clampInt(raw.giftPerLowGear, def.giftPerLowGear, 0),
    unlockGiftMinWorldLevel: clampInt(
      raw.unlockGiftMinWorldLevel,
      def.unlockGiftMinWorldLevel,
      0
    ),
    unlockGiftCount: clampInt(raw.unlockGiftCount, def.unlockGiftCount, 0),
    shop: {
      enabled:
        typeof rawShop.enabled === 'boolean'
          ? rawShop.enabled
          : def.shop.enabled,
      chancePct: clampPctFloat(rawShop.chancePct, def.shop.chancePct),
      priceWp: clampInt(rawShop.priceWp, def.shop.priceWp, 0),
      priceCr: clampInt(rawShop.priceCr, def.shop.priceCr, 0),
      stayMonths: clampInt(rawShop.stayMonths, def.shop.stayMonths, 0),
      maxRefreshes: clampInt(rawShop.maxRefreshes, def.shop.maxRefreshes, 0),
    },
  };
}

export function sanitizePilotRookieBoostState(
  raw: unknown
): PilotRookieBoostState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const src = raw as Partial<PilotRookieBoostState>;
  const clean: PilotRookieBoostState = {};

  if (src.thresholdGifted === true) {
    clean.thresholdGifted = true;
  }

  if (
    src.pendingUnlockPrompt &&
    typeof src.pendingUnlockPrompt === 'object' &&
    typeof src.pendingUnlockPrompt.gearId === 'string' &&
    VALID_MECH_CLASS_IDS.has(src.pendingUnlockPrompt.gearId)
  ) {
    clean.pendingUnlockPrompt = {
      gearId: src.pendingUnlockPrompt.gearId as MechClassId,
    };
  }

  if (src.premiumStock && typeof src.premiumStock === 'object') {
    const ps = src.premiumStock as Partial<RookieBoostPremiumStock>;
    const appearedDay =
      typeof ps.appearedDay === 'number' && Number.isFinite(ps.appearedDay)
        ? Math.max(0, Math.floor(ps.appearedDay))
        : -1;
    const expiresDay =
      typeof ps.expiresDay === 'number' && Number.isFinite(ps.expiresDay)
        ? Math.max(0, Math.floor(ps.expiresDay))
        : -1;
    const refreshesLeft =
      typeof ps.refreshesLeft === 'number' && Number.isFinite(ps.refreshesLeft)
        ? Math.floor(ps.refreshesLeft)
        : 0;
    if (appearedDay >= 0 && expiresDay >= appearedDay && refreshesLeft > 0) {
      clean.premiumStock = {
        appearedDay,
        expiresDay,
        refreshesLeft,
      };
    }
  }

  return Object.keys(clean).length > 0 ? clean : undefined;
}

function resolveDaysPerMonth(
  adminConfig?: Partial<Pick<AdminConfig, 'worldTime'>> | null
): number {
  const raw = adminConfig?.worldTime?.daysPerMonth;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  return DEFAULT_WORLD_TIME_CONFIG.daysPerMonth;
}

function resolveMaxLevelCap(
  adminConfig?: Partial<Pick<AdminConfig, 'maxLevel'>> | null
): number {
  const raw = adminConfig?.maxLevel;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
    return Math.floor(raw);
  }
  return getMaxLevel();
}

export function getHighestOwnedGearLevel(
  pilot: Pick<PilotAccount, 'gears'> | null | undefined
): number {
  if (!pilot?.gears) return 0;
  let highest = 0;
  for (const gear of Object.values(pilot.gears)) {
    if (gear?.owned && typeof gear.level === 'number' && Number.isFinite(gear.level)) {
      if (gear.level > highest) {
        highest = Math.floor(gear.level);
      }
    }
  }
  return highest;
}

export function computeRookieBoostTargetLevel(
  pilot: Pick<PilotAccount, 'gears'> | null | undefined,
  worldValue: number,
  rookieCfg: RookieBoostConfig,
  maxLevelCap: number = getMaxLevel()
): number {
  const rawTarget = Math.floor((Math.max(0, worldValue) * rookieCfg.pct) / 100);
  const highestOwned = getHighestOwnedGearLevel(pilot);
  return Math.max(0, Math.min(rawTarget, highestOwned, Math.max(1, Math.floor(maxLevelCap))));
}

export type RookieBoostPreviewReason =
  | 'switch_off'
  | 'not_active'
  | 'no_card'
  | 'not_owned'
  | 'at_target';

export interface RookieBoostPreviewResult {
  ok: boolean;
  reason?: RookieBoostPreviewReason;
  fromLevel: number;
  toLevel: number;
}

export interface RookieBoostUseResult extends RookieBoostPreviewResult {
  pilot: PilotAccount;
  statPointsGained: number;
  logLine?: string;
}

type RookieBoostAdminInput = Partial<
  Pick<
    AdminConfig,
    'rookieBoost' | 'worldLevel' | 'worldTime' | 'starterSupport' | 'maxLevel'
  >
>;

function extractConfigs(
  cfgOrAdmin?: RookieBoostAdminInput | Partial<RookieBoostConfig> | null
): { adminSlice: RookieBoostAdminInput; rookieCfg: RookieBoostConfig } {
  if (!cfgOrAdmin || typeof cfgOrAdmin !== 'object') {
    return {
      adminSlice: {},
      rookieCfg: sanitizeRookieBoostConfig(undefined),
    };
  }
  if (
    'rookieBoost' in cfgOrAdmin ||
    'worldLevel' in cfgOrAdmin ||
    'worldTime' in cfgOrAdmin ||
    'maxLevel' in cfgOrAdmin
  ) {
    const adminSlice = cfgOrAdmin as RookieBoostAdminInput;
    return {
      adminSlice,
      rookieCfg: sanitizeRookieBoostConfig(adminSlice.rookieBoost),
    };
  }
  const rookieCfg = sanitizeRookieBoostConfig(
    cfgOrAdmin as Partial<RookieBoostConfig>
  );
  return {
    adminSlice: { rookieBoost: rookieCfg },
    rookieCfg,
  };
}

export function previewRookieBoost(
  pilot: PilotAccount,
  cfg?: RookieBoostAdminInput | Partial<RookieBoostConfig> | null,
  worldDay?: number,
  gearId?: MechClassId
): RookieBoostPreviewResult {
  const { adminSlice, rookieCfg } = extractConfigs(cfg);
  const targetGear = gearId ? pilot.gears?.[gearId] : undefined;
  const fromLevel = targetGear?.owned ? Math.floor(targetGear.level) : 0;

  if (!rookieCfg.enabled) {
    return { ok: false, reason: 'switch_off', fromLevel, toLevel: fromLevel };
  }

  const resolvedDay =
    worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0);
  const worldView = getWorldLevelView(pilot, adminSlice, resolvedDay);
  if (!worldView.active) {
    return { ok: false, reason: 'not_active', fromLevel, toLevel: fromLevel };
  }

  const maxCap = resolveMaxLevelCap(adminSlice);
  const toLevel = computeRookieBoostTargetLevel(
    pilot,
    worldView.worldValue,
    rookieCfg,
    maxCap
  );

  const ownedCards = Math.max(
    0,
    Math.floor(pilot.cards?.[ROOKIE_BOOST_CARD_ID] ?? 0)
  );
  if (ownedCards <= 0) {
    return { ok: false, reason: 'no_card', fromLevel, toLevel };
  }

  if (!targetGear || !targetGear.owned) {
    return { ok: false, reason: 'not_owned', fromLevel: 0, toLevel };
  }

  if (fromLevel >= toLevel) {
    return { ok: false, reason: 'at_target', fromLevel, toLevel };
  }

  return { ok: true, fromLevel, toLevel };
}

export function applyRookieBoostCard(
  pilot: PilotAccount,
  cfg?: RookieBoostAdminInput | Partial<RookieBoostConfig> | null,
  worldDay?: number,
  gearId?: MechClassId
): RookieBoostUseResult {
  const preview = previewRookieBoost(pilot, cfg, worldDay, gearId);
  if (!preview.ok || !gearId) {
    return {
      ...preview,
      pilot,
      statPointsGained: 0,
    };
  }

  const targetGear = pilot.gears[gearId];
  let totalExpNeeded = 0;
  for (let lv = preview.fromLevel; lv < preview.toLevel; lv += 1) {
    totalExpNeeded += getExpForNextLevel(lv);
  }
  const deltaExp = Math.max(0, totalExpNeeded - Math.max(0, Math.round(targetGear.exp)));
  const levelRes = applyExpToGear(targetGear, deltaExp);

  // Guarantee exact target level & stat points even if runtime maxLevel wasn't synced to adminConfig.maxLevel
  const expectedGainedLevels = Math.max(0, preview.toLevel - preview.fromLevel);
  const expectedStatPoints =
    expectedGainedLevels * BALANCE_CONFIG.statPointsPerLevel;
  const finalUnspent =
    levelRes.newLevel === preview.toLevel
      ? levelRes.updatedGear.unspentPoints
      : targetGear.unspentPoints + expectedStatPoints;
  const finalStatPointsGained =
    levelRes.newLevel === preview.toLevel
      ? levelRes.statPointsGained
      : expectedStatPoints;

  const updatedGear = {
    ...levelRes.updatedGear,
    level: preview.toLevel,
    exp: 0,
    unspentPoints: finalUnspent,
  };

  const nextCards = sanitizeOwnedCards(pilot.cards);
  const remaining = Math.max(0, (nextCards[ROOKIE_BOOST_CARD_ID] ?? 0) - 1);
  if (remaining > 0) {
    nextCards[ROOKIE_BOOST_CARD_ID] = remaining;
  } else {
    delete nextCards[ROOKIE_BOOST_CARD_ID];
  }

  let nextRookieState = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  if (nextRookieState?.pendingUnlockPrompt?.gearId === gearId) {
    const { pendingUnlockPrompt: _cleared, ...restState } = nextRookieState;
    nextRookieState =
      Object.keys(restState).length > 0 ? restState : undefined;
  }

  const { rookieBoostState: _oldState, ...pilotWithoutState } = pilot;
  const nextPilot: PilotAccount = {
    ...pilotWithoutState,
    cards: nextCards,
    gears: {
      ...pilot.gears,
      [gearId]: updatedGear,
    },
    ...(nextRookieState ? { rookieBoostState: nextRookieState } : {}),
  };

  const logLine = `Rookie Boost Card: ${gearId} Lv.${preview.fromLevel} -> Lv.${preview.toLevel} (+${finalStatPointsGained} stat points)`;
  return {
    ...preview,
    pilot: nextPilot,
    statPointsGained: finalStatPointsGained,
    logLine,
  };
}

export interface RookieBoostGiftResult {
  pilot: PilotAccount;
  cardsAdded: number;
  pushBanner: boolean;
  changed: boolean;
}

export function grantRookieBoostCardsToPilot(
  pilot: PilotAccount,
  count: number
): RookieBoostGiftResult {
  const addQty = Number.isFinite(count) ? Math.floor(count) : 0;
  if (addQty <= 0) {
    return { pilot, cardsAdded: 0, pushBanner: false, changed: false };
  }
  const nextCards = addOwnedCard(pilot.cards, ROOKIE_BOOST_CARD_ID, addQty);
  return {
    pilot: {
      ...pilot,
      cards: nextCards,
    },
    cardsAdded: addQty,
    pushBanner: true,
    changed: true,
  };
}

export function stepRookieBoostOnWorldDayTick(
  pilot: PilotAccount,
  adminConfig?: RookieBoostAdminInput | null,
  worldDay?: number
): RookieBoostGiftResult {
  const rookieCfg = sanitizeRookieBoostConfig(adminConfig?.rookieBoost);
  const resolvedDay = Math.max(
    0,
    Math.floor(
      worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0)
    )
  );
  let nextState = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  let stateChanged = false;

  // ITEM 4: remove expired premiumStock on world-day tick
  if (
    nextState?.premiumStock &&
    resolvedDay > nextState.premiumStock.expiresDay
  ) {
    const { premiumStock: _expired, ...rest } = nextState;
    nextState = Object.keys(rest).length > 0 ? rest : undefined;
    stateChanged = true;
  }

  let nextCards = pilot.cards;
  let cardsAdded = 0;

  // ITEM 3a: threshold gift when worldValue first reaches giftAtWorldLevel
  if (rookieCfg.enabled && !nextState?.thresholdGifted) {
    const worldView = getWorldLevelView(pilot, adminConfig, resolvedDay);
    if (
      worldView.active &&
      worldView.worldValue >= rookieCfg.giftAtWorldLevel
    ) {
      const maxCap = resolveMaxLevelCap(adminConfig);
      const targetLevel = computeRookieBoostTargetLevel(
        pilot,
        worldView.worldValue,
        rookieCfg,
        maxCap
      );
      let lowGearCount = 0;
      for (const gear of Object.values(pilot.gears)) {
        if (gear?.owned && Math.floor(gear.level) < targetLevel) {
          lowGearCount += 1;
        }
      }
      cardsAdded = lowGearCount * rookieCfg.giftPerLowGear;
      if (cardsAdded > 0) {
        nextCards = addOwnedCard(pilot.cards, ROOKIE_BOOST_CARD_ID, cardsAdded);
      }
      nextState = {
        ...(nextState ?? {}),
        thresholdGifted: true,
      };
      stateChanged = true;
    }
  }

  if (!stateChanged && cardsAdded <= 0) {
    return { pilot, cardsAdded: 0, pushBanner: false, changed: false };
  }

  const { rookieBoostState: _oldState, ...pilotBase } = pilot;
  const nextPilot: PilotAccount = {
    ...pilotBase,
    ...(nextCards !== undefined ? { cards: nextCards } : {}),
    ...(nextState ? { rookieBoostState: nextState } : {}),
  };

  return {
    pilot: nextPilot,
    cardsAdded,
    pushBanner: cardsAdded > 0,
    changed: true,
  };
}

export function applyRookieBoostUnlockGift(
  pilot: PilotAccount,
  adminConfig?: RookieBoostAdminInput | null,
  worldDay?: number,
  gearId?: MechClassId
): RookieBoostGiftResult {
  if (!gearId) {
    return { pilot, cardsAdded: 0, pushBanner: false, changed: false };
  }
  const rookieCfg = sanitizeRookieBoostConfig(adminConfig?.rookieBoost);
  if (!rookieCfg.enabled) {
    return { pilot, cardsAdded: 0, pushBanner: false, changed: false };
  }
  const resolvedDay = Math.max(
    0,
    Math.floor(
      worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0)
    )
  );
  const worldView = getWorldLevelView(pilot, adminConfig, resolvedDay);
  if (
    !worldView.active ||
    worldView.worldValue < rookieCfg.unlockGiftMinWorldLevel
  ) {
    return { pilot, cardsAdded: 0, pushBanner: false, changed: false };
  }

  const addQty = rookieCfg.unlockGiftCount;
  const nextCards =
    addQty > 0
      ? addOwnedCard(pilot.cards, ROOKIE_BOOST_CARD_ID, addQty)
      : pilot.cards;
  const prevState = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  const nextState: PilotRookieBoostState = {
    ...(prevState ?? {}),
    pendingUnlockPrompt: { gearId },
  };

  return {
    pilot: {
      ...pilot,
      ...(nextCards !== undefined ? { cards: nextCards } : {}),
      rookieBoostState: nextState,
    },
    cardsAdded: addQty,
    pushBanner: addQty > 0,
    changed: true,
  };
}

export interface PremiumStockRefreshResult {
  pilot: PilotAccount;
  created: boolean;
  removed: boolean;
}

export function stepPremiumStockOnWpRefresh(
  pilot: PilotAccount,
  adminConfig?: RookieBoostAdminInput | null,
  worldDay?: number,
  rng: () => number = Math.random
): PremiumStockRefreshResult {
  const rookieCfg = sanitizeRookieBoostConfig(adminConfig?.rookieBoost);
  const dpm = resolveDaysPerMonth(adminConfig);
  const day = Math.max(
    0,
    Math.floor(
      worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0)
    )
  );

  const prevState = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  const curStock = prevState?.premiumStock;

  if (curStock) {
    const nextRefreshes = curStock.refreshesLeft - 1;
    if (nextRefreshes <= 0 || day > curStock.expiresDay) {
      const { premiumStock: _dropped, ...restState } = prevState!;
      const nextState =
        Object.keys(restState).length > 0 ? restState : undefined;
      const { rookieBoostState: _old, ...pilotBase } = pilot;
      return {
        pilot: {
          ...pilotBase,
          ...(nextState ? { rookieBoostState: nextState } : {}),
        },
        created: false,
        removed: true,
      };
    }

    const nextState: PilotRookieBoostState = {
      ...prevState,
      premiumStock: {
        ...curStock,
        refreshesLeft: nextRefreshes,
      },
    };
    return {
      pilot: {
        ...pilot,
        rookieBoostState: nextState,
      },
      created: false,
      removed: false,
    };
  }

  if (
    rookieCfg.enabled &&
    rookieCfg.shop.enabled &&
    rookieCfg.shop.chancePct > 0 &&
    rookieCfg.shop.maxRefreshes > 0
  ) {
    const roll = rng();
    if (roll < rookieCfg.shop.chancePct / 100) {
      const expiresDay = day + rookieCfg.shop.stayMonths * dpm;
      const nextState: PilotRookieBoostState = {
        ...(prevState ?? {}),
        premiumStock: {
          appearedDay: day,
          expiresDay,
          refreshesLeft: rookieCfg.shop.maxRefreshes,
        },
      };
      return {
        pilot: {
          ...pilot,
          rookieBoostState: nextState,
        },
        created: true,
        removed: false,
      };
    }
  }

  return { pilot, created: false, removed: false };
}

export type BuyPremiumRookieCardReason =
  | 'switch_off'
  | 'none'
  | 'no_wp'
  | 'no_cr';

export interface BuyPremiumRookieCardResult {
  ok: boolean;
  reason?: BuyPremiumRookieCardReason;
  pilot: PilotAccount;
}

export function buyPremiumRookieCardFromPilot(
  pilot: PilotAccount,
  adminConfig?: RookieBoostAdminInput | null,
  worldDay?: number
): BuyPremiumRookieCardResult {
  const rookieCfg = sanitizeRookieBoostConfig(adminConfig?.rookieBoost);
  if (!rookieCfg.enabled || !rookieCfg.shop.enabled) {
    return { ok: false, reason: 'switch_off', pilot };
  }

  const day = Math.max(
    0,
    Math.floor(
      worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0)
    )
  );
  const prevState = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  const stock = prevState?.premiumStock;
  if (!stock || day > stock.expiresDay || stock.refreshesLeft <= 0) {
    return { ok: false, reason: 'none', pilot };
  }

  const priceWp = rookieCfg.shop.priceWp;
  const priceCr = rookieCfg.shop.priceCr;
  if (Math.floor(pilot.warPoints ?? 0) < priceWp) {
    return { ok: false, reason: 'no_wp', pilot };
  }
  if (Math.floor(pilot.credits ?? 0) < priceCr) {
    return { ok: false, reason: 'no_cr', pilot };
  }

  const nextCards = addOwnedCard(pilot.cards, ROOKIE_BOOST_CARD_ID, 1);
  const { premiumStock: _bought, ...restState } = prevState!;
  const nextState = Object.keys(restState).length > 0 ? restState : undefined;
  const { rookieBoostState: _old, ...pilotBase } = pilot;

  return {
    ok: true,
    pilot: {
      ...pilotBase,
      warPoints: Math.max(0, Math.round((pilot.warPoints ?? 0) - priceWp)),
      credits: Math.max(0, Math.round((pilot.credits ?? 0) - priceCr)),
      cards: nextCards,
      ...(nextState ? { rookieBoostState: nextState } : {}),
    },
  };
}

export interface PremiumStockView {
  present: boolean;
  monthsLeft: number;
  refreshesLeft: number;
  priceWp: number;
  priceCr: number;
  canBuy: boolean;
  missingWp: number;
  missingCr: number;
}

export function getPremiumStockView(
  pilot: Pick<PilotAccount, 'credits' | 'warPoints' | 'worldClock' | 'rookieBoostState'>,
  adminConfig?: RookieBoostAdminInput | null,
  worldDay?: number
): PremiumStockView {
  const rookieCfg = sanitizeRookieBoostConfig(adminConfig?.rookieBoost);
  const dpm = resolveDaysPerMonth(adminConfig);
  const day = Math.max(
    0,
    Math.floor(
      worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0)
    )
  );
  const state = sanitizePilotRookieBoostState(pilot.rookieBoostState);
  const stock = state?.premiumStock;
  const priceWp = rookieCfg.shop.priceWp;
  const priceCr = rookieCfg.shop.priceCr;

  const present = Boolean(
    rookieCfg.enabled &&
      rookieCfg.shop.enabled &&
      stock &&
      day <= stock.expiresDay &&
      stock.refreshesLeft > 0
  );
  const monthsLeft =
    present && stock
      ? Math.max(0, Math.ceil((stock.expiresDay - day) / dpm))
      : 0;
  const refreshesLeft = present && stock ? stock.refreshesLeft : 0;
  const missingWp = Math.max(0, priceWp - Math.floor(pilot.warPoints ?? 0));
  const missingCr = Math.max(0, priceCr - Math.floor(pilot.credits ?? 0));
  const canBuy = present && missingWp === 0 && missingCr === 0;

  return {
    present,
    monthsLeft,
    refreshesLeft,
    priceWp,
    priceCr,
    canBuy,
    missingWp,
    missingCr,
  };
}
