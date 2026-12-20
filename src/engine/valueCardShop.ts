import type {
  AdminConfig,
  CardTiersConfig,
  TierTuple5,
  ValueCardAmountRange,
  ValueCardRangeTuple5,
  ValueCardShopConfig,
  ValueCardShopKind,
  ValueCardShopListing,
} from '../types/game';
import {
  DEFAULT_CARD_TIERS_CONFIG,
  sanitizeCardTiersConfig,
  type CardTierNumber,
} from './cardTiers';
import { makeCardId, type CardKind } from './starterEvent';

export const DEFAULT_VALUE_CARD_SHOP_CONFIG: ValueCardShopConfig = {
  enabled: true,
  creditShop: {
    baseRatePct: 40,
    stepFactor: 0.75,
    minRatePct: 1,
    sellsExp: true,
    sellsCredit: false,
  },
  wpShop: {
    rateMult: 2,
    sellsExp: true,
    sellsCredit: true,
  },
  amountCredit: [
    [3, 10],
    [3, 9],
    [2, 8],
    [2, 7],
    [1, 5],
  ],
  amountWp: [
    [3, 10],
    [3, 9],
    [2, 8],
    [2, 7],
    [1, 5],
  ],
  expPriceWp: [100, 250, 400, 700, 1200],
  creditPerWp: 20,
  creditCardPremiumPct: 20,
};

function cloneRanges(ranges: ValueCardRangeTuple5): ValueCardRangeTuple5 {
  return ranges.map((r) => [r[0], r[1]] as ValueCardAmountRange) as ValueCardRangeTuple5;
}

export function cloneValueCardShopConfig(
  cfg: ValueCardShopConfig = DEFAULT_VALUE_CARD_SHOP_CONFIG
): ValueCardShopConfig {
  return {
    enabled: Boolean(cfg.enabled),
    creditShop: {
      baseRatePct: cfg.creditShop.baseRatePct,
      stepFactor: cfg.creditShop.stepFactor,
      minRatePct: cfg.creditShop.minRatePct,
      sellsExp: Boolean(cfg.creditShop.sellsExp),
      sellsCredit: Boolean(cfg.creditShop.sellsCredit),
    },
    wpShop: {
      rateMult: cfg.wpShop.rateMult,
      sellsExp: Boolean(cfg.wpShop.sellsExp),
      sellsCredit: Boolean(cfg.wpShop.sellsCredit),
    },
    amountCredit: cloneRanges(cfg.amountCredit),
    amountWp: cloneRanges(cfg.amountWp),
    expPriceWp: [...cfg.expPriceWp] as TierTuple5,
    creditPerWp: cfg.creditPerWp,
    creditCardPremiumPct: cfg.creditCardPremiumPct,
  };
}

function clampPct(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

function sanitizeNonNegFloat(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function sanitizeMinOneFloat(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return n;
}

function sanitizeRangeTuple(
  raw: unknown,
  fallback: ValueCardRangeTuple5
): ValueCardRangeTuple5 {
  if (!Array.isArray(raw) || raw.length !== 5) {
    return cloneRanges(fallback);
  }
  const out: ValueCardAmountRange[] = [];
  for (let i = 0; i < 5; i++) {
    const entry = raw[i];
    if (!Array.isArray(entry) || entry.length < 2) {
      out.push([...fallback[i]] as ValueCardAmountRange);
      continue;
    }
    const rawMin = typeof entry[0] === 'number' ? entry[0] : Number(entry[0]);
    const rawMax = typeof entry[1] === 'number' ? entry[1] : Number(entry[1]);
    const min = Number.isFinite(rawMin)
      ? Math.max(0, Math.floor(rawMin))
      : fallback[i][0];
    const max = Number.isFinite(rawMax)
      ? Math.max(min, Math.floor(rawMax))
      : Math.max(min, fallback[i][1]);
    out.push([min, max]);
  }
  return out as ValueCardRangeTuple5;
}

function sanitizePriceTuple(raw: unknown, fallback: TierTuple5): TierTuple5 {
  if (!Array.isArray(raw) || raw.length !== 5) {
    return [...fallback] as TierTuple5;
  }
  const out: number[] = [];
  for (let i = 0; i < 5; i++) {
    const n = typeof raw[i] === 'number' ? raw[i] : Number(raw[i]);
    out.push(
      Number.isFinite(n) && n >= 1 ? Math.round(n) : fallback[i]
    );
  }
  return out as TierTuple5;
}

export function sanitizeValueCardShopConfig(raw: unknown): ValueCardShopConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneValueCardShopConfig();
  }
  const obj = raw as Record<string, unknown>;
  const d = DEFAULT_VALUE_CARD_SHOP_CONFIG;

  const rawCredit =
    obj.creditShop && typeof obj.creditShop === 'object' && !Array.isArray(obj.creditShop)
      ? (obj.creditShop as Record<string, unknown>)
      : {};
  const rawWp =
    obj.wpShop && typeof obj.wpShop === 'object' && !Array.isArray(obj.wpShop)
      ? (obj.wpShop as Record<string, unknown>)
      : {};

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : d.enabled,
    creditShop: {
      baseRatePct: clampPct(rawCredit.baseRatePct, d.creditShop.baseRatePct),
      stepFactor: sanitizeNonNegFloat(
        rawCredit.stepFactor,
        d.creditShop.stepFactor
      ),
      minRatePct: clampPct(rawCredit.minRatePct, d.creditShop.minRatePct),
      sellsExp:
        typeof rawCredit.sellsExp === 'boolean'
          ? rawCredit.sellsExp
          : d.creditShop.sellsExp,
      sellsCredit:
        typeof rawCredit.sellsCredit === 'boolean'
          ? rawCredit.sellsCredit
          : d.creditShop.sellsCredit,
    },
    wpShop: {
      rateMult: sanitizeNonNegFloat(rawWp.rateMult, d.wpShop.rateMult),
      sellsExp:
        typeof rawWp.sellsExp === 'boolean'
          ? rawWp.sellsExp
          : d.wpShop.sellsExp,
      sellsCredit:
        typeof rawWp.sellsCredit === 'boolean'
          ? rawWp.sellsCredit
          : d.wpShop.sellsCredit,
    },
    amountCredit: sanitizeRangeTuple(obj.amountCredit, d.amountCredit),
    amountWp: sanitizeRangeTuple(obj.amountWp, d.amountWp),
    expPriceWp: sanitizePriceTuple(obj.expPriceWp, d.expPriceWp),
    creditPerWp: sanitizeMinOneFloat(obj.creditPerWp, d.creditPerWp),
    creditCardPremiumPct: clampPct(
      obj.creditCardPremiumPct,
      d.creditCardPremiumPct
    ),
  };
}

export function resolveValueCardShopConfig(
  cfgOrAdmin?: ValueCardShopConfig | AdminConfig | null
): ValueCardShopConfig {
  if (!cfgOrAdmin) return cloneValueCardShopConfig();
  if ('showRawI18nKeys' in cfgOrAdmin || 'valueCardShop' in cfgOrAdmin) {
    return sanitizeValueCardShopConfig((cfgOrAdmin as AdminConfig).valueCardShop);
  }
  return sanitizeValueCardShopConfig(cfgOrAdmin);
}

function resolveCardTiers(
  cardTiersOrAdmin?: CardTiersConfig | AdminConfig | null
): CardTiersConfig {
  if (!cardTiersOrAdmin) return DEFAULT_CARD_TIERS_CONFIG;
  if ('showRawI18nKeys' in cardTiersOrAdmin || 'cardTiers' in cardTiersOrAdmin) {
    return sanitizeCardTiersConfig((cardTiersOrAdmin as AdminConfig).cardTiers);
  }
  return sanitizeCardTiersConfig(cardTiersOrAdmin);
}

export function getValueCardRatePct(
  shop: ValueCardShopKind,
  tier: CardTierNumber | number,
  cfgOrAdmin?: ValueCardShopConfig | AdminConfig | null
): number {
  const cfg = resolveValueCardShopConfig(cfgOrAdmin);
  const safeTier = Math.max(1, Math.min(5, Math.floor(tier))) as CardTierNumber;
  const creditRaw = Math.max(
    cfg.creditShop.minRatePct,
    Math.min(
      100,
      cfg.creditShop.baseRatePct *
        Math.pow(cfg.creditShop.stepFactor, safeTier - 1)
    )
  );
  if (shop === 'credit') {
    return Math.round(creditRaw * 10) / 10;
  }
  const wpRaw = Math.max(0, Math.min(100, creditRaw * cfg.wpShop.rateMult));
  return Math.round(wpRaw * 10) / 10;
}

export function getValueCardPrice(
  shop: ValueCardShopKind,
  kind: CardKind,
  tier: CardTierNumber | number,
  cfgOrAdmin?: ValueCardShopConfig | AdminConfig | null,
  cardTiersOrAdmin?: CardTiersConfig | AdminConfig | null
): number | null {
  const cfg = resolveValueCardShopConfig(cfgOrAdmin);
  const tiers = resolveCardTiers(
    cardTiersOrAdmin ??
      (cfgOrAdmin && ('showRawI18nKeys' in cfgOrAdmin || 'cardTiers' in cfgOrAdmin)
        ? (cfgOrAdmin as AdminConfig)
        : null)
  );
  const idx = Math.max(0, Math.min(4, Math.floor(tier) - 1));
  if (kind === 'exp') {
    const wpPrice = Math.max(1, Math.round(cfg.expPriceWp[idx]));
    return shop === 'wp'
      ? wpPrice
      : Math.max(1, Math.round(wpPrice * cfg.creditPerWp));
  }
  if (kind === 'wp') {
    return null;
  }
  if (shop === 'credit') {
    return null;
  }
  const creditVal = tiers.credit.values[idx];
  return Math.max(
    1,
    Math.round(
      (creditVal / Math.max(1, cfg.creditPerWp)) *
        (1 + cfg.creditCardPremiumPct / 100)
    )
  );
}

export interface ResolvedValueCardInfo {
  cardId: string;
  kind: CardKind;
  tier: CardTierNumber;
  value: number;
}

export function resolveValueCardInfoById(
  cardId: string,
  cardTiersOrAdmin?: CardTiersConfig | AdminConfig | null
): ResolvedValueCardInfo | null {
  if (typeof cardId !== 'string') return null;
  const cleanId = cardId.trim();
  const tiers = resolveCardTiers(cardTiersOrAdmin);
  for (let i = 0; i < 5; i++) {
    const tier = (i + 1) as CardTierNumber;
    const expVal = tiers.exp.values[i];
    if (makeCardId('exp', expVal) === cleanId) {
      return { cardId: cleanId, kind: 'exp', tier, value: expVal };
    }
    const creditVal = tiers.credit.values[i];
    if (makeCardId('credit', creditVal) === cleanId) {
      return { cardId: cleanId, kind: 'credit', tier, value: creditVal };
    }
  }
  return null;
}

function rollIntInclusive(
  min: number,
  max: number,
  rng: () => number
): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (hi <= lo) return lo;
  return lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
}

export function rollValueCardStock(
  shop: ValueCardShopKind,
  cfgOrAdmin?: ValueCardShopConfig | AdminConfig | null,
  cardTiersOrAdmin?: CardTiersConfig | AdminConfig | null,
  rng: () => number = Math.random
): ValueCardShopListing[] {
  const cfg = resolveValueCardShopConfig(cfgOrAdmin);
  if (!cfg.enabled) return [];

  const tiers = resolveCardTiers(
    cardTiersOrAdmin ??
      (cfgOrAdmin && ('showRawI18nKeys' in cfgOrAdmin || 'cardTiers' in cfgOrAdmin)
        ? (cfgOrAdmin as AdminConfig)
        : null)
  );
  const shopCfg = shop === 'credit' ? cfg.creditShop : cfg.wpShop;
  const ranges = shop === 'credit' ? cfg.amountCredit : cfg.amountWp;
  const kinds: CardKind[] = [];
  if (shopCfg.sellsExp) kinds.push('exp');
  if (shopCfg.sellsCredit) kinds.push('credit');
  if (kinds.length === 0) return [];

  const listings: ValueCardShopListing[] = [];
  for (const kind of kinds) {
    const values = kind === 'exp' ? tiers.exp.values : tiers.credit.values;
    for (let i = 0; i < 5; i++) {
      const tier = (i + 1) as CardTierNumber;
      const ratePct = getValueCardRatePct(shop, tier, cfg);
      const hit =
        ratePct >= 100
          ? true
          : ratePct > 0 && rng() * 100 < ratePct;
      if (!hit) continue;
      const [minAmt, maxAmt] = ranges[i];
      const remaining = rollIntInclusive(minAmt, maxAmt, rng);
      if (remaining <= 0) continue;
      listings.push({
        cardId: makeCardId(kind, values[i]),
        remaining,
      });
    }
  }
  return listings;
}

export function sanitizeValueCardStock(
  rawStock: unknown,
  cardTiersOrAdmin?: CardTiersConfig | AdminConfig | null,
  shop?: ValueCardShopKind
): ValueCardShopListing[] {
  if (!Array.isArray(rawStock)) return [];
  const tiers = resolveCardTiers(cardTiersOrAdmin);
  const seen = new Set<string>();
  const clean: ValueCardShopListing[] = [];

  for (const entry of rawStock) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rawId = (entry as { cardId?: unknown }).cardId;
    const cardId = typeof rawId === 'string' ? rawId.trim() : '';
    if (!cardId || seen.has(cardId)) continue;
    const info = resolveValueCardInfoById(cardId, tiers);
    if (!info) continue;
    if (shop === 'credit' && info.kind === 'credit') continue;
    seen.add(info.cardId);
    const rawRem = Number((entry as { remaining?: unknown }).remaining);
    const remaining = Number.isFinite(rawRem)
      ? Math.max(0, Math.floor(rawRem))
      : 0;
    clean.push({ cardId: info.cardId, remaining });
  }

  return clean;
}
