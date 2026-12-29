import type {
  AdminConfig,
  ConsumableItem,
  ItemInstance,
  MysteryBoxContentId,
  MysteryBoxRow,
  MysteryBoxesConfig,
  PilotAccount,
  SupplyTemplate,
} from '../types/game';
import {
  DEFAULT_MYSTERY_BOXES_CONFIG,
  DEFAULT_MYSTERY_BOX_FAMILY_WEIGHTS,
  DEFAULT_NANO_BOX_TIER_RANGES,
  getEffectiveMysteryBoxStats,
  sanitizeMysteryBoxesConfig,
} from '../data/mysteryBoxes';
import {
  SUPPLY_TEMPLATES,
  getSupplyTemplateById,
} from '../data/consumables';
import { ITEM_TEMPLATES, SHOP_CONFIG } from '../data/items';
import { BUFF_CARD_KINDS, getBuffCardId } from '../data/buffCards';
import {
  pickEligibleModuleTemplate,
  sanitizeModuleDropConfig,
} from './moduleDrop';
import { getCardTierValue } from './cardTiers';
import { addOwnedCard, makeCardId } from './starterEvent';
import { grantBuffCardToPilot } from './buffCards';
import { generateItemInstance } from './equipment';
import { computeSupplyPrice } from './itemPrice';
import { getSupplyStackCap } from './supplies';
import { addSupplyWithOverflow } from './supplyRewards';
import { creditBaseNmWithOverflow, isNanoEnabled } from './nanoMaterial';
import { getMapNodes } from '../data/maps';

export const MYSTERY_BOX_STACK_CAP = 99999;
export const NANO_NOT_IMPLEMENTED_MSG_VI = 'Vật liệu nano chưa có trong game';
export const NANO_NOT_IMPLEMENTED_MSG_EN =
  'Nano materials are not yet in the game';

export type MysteryBoxRollItemKind =
  | 'supply'
  | 'module'
  | 'value_card'
  | 'buff_card'
  | 'nano';

export interface MysteryBoxRollResult {
  rowId: string;
  content: MysteryBoxContentId;
  itemKind: MysteryBoxRollItemKind;
  jackpot: boolean;
  family: string;
  tier: number;
  itemId: string;
  qty: number;
}

export interface MysteryBoxGrantedEntry {
  itemKind: MysteryBoxRollItemKind;
  itemId: string;
  family: string;
  tier: number;
  jackpot: boolean;
  qty: number;
  rolledQty: number;
  lostQty: number;
  instanceIds?: string[];
  nanoBaseId?: string;
  nanoSold?: number;
  nanoSoldCr?: number;
}

export interface ApplyMysteryBoxRollResult {
  pilot: PilotAccount;
  granted: MysteryBoxGrantedEntry;
  soldForCredit: number;
  createdItems: ItemInstance[];
}

export type MysteryBoxOpenBlockReason =
  | 'disabled'
  | 'not_found'
  | 'nano_not_implemented'
  | 'nano_disabled'
  | 'no_base';

export type MysteryBoxRowCheck =
  | { ok: true; row: MysteryBoxRow }
  | { ok: false; reason: MysteryBoxOpenBlockReason; message?: string };

export function makeMysteryBoxConsumableId(rowId: string): string {
  return `mystery_box_${rowId}`;
}

export function getMysteryBoxStockCount(
  consumables: readonly ConsumableItem[] | undefined,
  rowId: string
): number {
  const cleanId = rowId.trim();
  if (!cleanId || !Array.isArray(consumables)) return 0;
  let total = 0;
  for (const c of consumables) {
    if (c.kind === 'mystery_box' && c.templateId === cleanId && c.quantity > 0) {
      total += Math.floor(c.quantity);
    }
  }
  return total;
}

export function grantMysteryBox(
  consumables: readonly ConsumableItem[],
  rowId: string,
  qty: number
): { consumables: ConsumableItem[]; added: number; lost: number } {
  const cleanId = typeof rowId === 'string' ? rowId.trim() : '';
  const safeQty = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
  if (!cleanId || safeQty <= 0) {
    return { consumables: [...consumables], added: 0, lost: 0 };
  }

  const existingIdx = consumables.findIndex(
    (c) => c.kind === 'mystery_box' && c.templateId === cleanId
  );
  if (existingIdx >= 0) {
    const prevQty = Math.max(0, Math.floor(consumables[existingIdx].quantity));
    const nextQty = Math.min(MYSTERY_BOX_STACK_CAP, prevQty + safeQty);
    const added = Math.max(0, nextQty - prevQty);
    const lost = Math.max(0, safeQty - added);
    return {
      consumables: consumables.map((c, i) =>
        i === existingIdx ? { ...c, quantity: nextQty } : c
      ),
      added,
      lost,
    };
  }

  const added = Math.min(MYSTERY_BOX_STACK_CAP, safeQty);
  const lost = Math.max(0, safeQty - added);
  return {
    consumables: [
      ...consumables,
      {
        id: makeMysteryBoxConsumableId(cleanId),
        kind: 'mystery_box',
        templateId: cleanId,
        quantity: added,
      },
    ],
    added,
    lost,
  };
}

export function canOpenMysteryBoxRow(
  rowId: string,
  cfg?: MysteryBoxesConfig | null,
  adminConfig?: Partial<AdminConfig> | null
): MysteryBoxRowCheck {
  const resolved = cfg ?? DEFAULT_MYSTERY_BOXES_CONFIG;
  if (!resolved.enabled) {
    return { ok: false, reason: 'disabled' };
  }
  const row = resolved.rows.find((r) => r.id === rowId);
  if (!row) {
    return { ok: false, reason: 'not_found' };
  }
  if (!row.enabled) {
    return { ok: false, reason: 'disabled' };
  }
  if (row.content === 'nano' && !isNanoEnabled(adminConfig?.baseLife)) {
    return {
      ok: false,
      reason: 'nano_disabled',
      message: NANO_NOT_IMPLEMENTED_MSG_VI,
    };
  }
  return { ok: true, row };
}

function pickWeightedEntry<T>(
  entries: Array<{ value: T; weight: number }>,
  rng: () => number
): T | null {
  const positive = entries.filter(
    (e) => Number.isFinite(e.weight) && e.weight > 0
  );
  if (positive.length === 0) return null;
  if (positive.length === 1) return positive[0].value;
  let total = 0;
  for (const e of positive) total += e.weight;
  let roll = rng() * total;
  for (const e of positive) {
    roll -= e.weight;
    if (roll <= 0) return e.value;
  }
  return positive[positive.length - 1].value;
}

function pickWeightedTier(
  weights: Record<number, number>,
  rng: () => number,
  maxTier: number
): number {
  const entries: Array<{ value: number; weight: number }> = [];
  for (const [k, v] of Object.entries(weights)) {
    const rawTier = Math.round(Number(k));
    if (!Number.isFinite(rawTier) || rawTier < 1) continue;
    const tier = Math.min(maxTier, rawTier);
    const w = Number(v);
    if (Number.isFinite(w) && w > 0) {
      entries.push({ value: tier, weight: w });
    }
  }
  entries.sort((a, b) => a.value - b.value);
  return pickWeightedEntry(entries, rng) ?? 1;
}

function pickSupplyTemplate(
  family: string,
  tier: number,
  rng: () => number
): SupplyTemplate | null {
  const exact = SUPPLY_TEMPLATES.filter(
    (t) => t.family === family && t.tier === tier
  );
  if (exact.length > 0) {
    return exact.length === 1
      ? exact[0]
      : exact[Math.floor(rng() * exact.length)] ?? exact[0];
  }
  const sameFamily = SUPPLY_TEMPLATES.filter((t) => t.family === family);
  if (sameFamily.length > 0) {
    let best = sameFamily[0];
    let bestDist = Math.abs(best.tier - tier);
    for (const t of sameFamily) {
      const dist = Math.abs(t.tier - tier);
      if (dist < bestDist) {
        best = t;
        bestDist = dist;
      }
    }
    return best;
  }
  return SUPPLY_TEMPLATES[0] ?? null;
}

export function getSupplySellPrice(
  template: Pick<SupplyTemplate, 'family' | 'tier' | 'priceOverride'> &
    Partial<Pick<SupplyTemplate, 'id' | 'effects'>>,
  adminConfig?: Partial<AdminConfig> | null
): number {
  return Math.round(
    computeSupplyPrice(template, adminConfig) * SHOP_CONFIG.sellPriceRatio
  );
}

export function rollMysteryBox(
  rowId: string,
  cfg?: MysteryBoxesConfig | null,
  rng: () => number = Math.random,
  adminConfig?: Partial<AdminConfig> | null
): MysteryBoxRollResult | null {
  const resolvedCfg = cfg
    ? cfg
    : adminConfig?.mysteryBoxes
      ? sanitizeMysteryBoxesConfig(adminConfig.mysteryBoxes)
      : DEFAULT_MYSTERY_BOXES_CONFIG;

  const check = canOpenMysteryBoxRow(rowId, resolvedCfg, adminConfig);
  if (!check.ok) return null;
  const { row } = check;
  const eff = getEffectiveMysteryBoxStats(row, resolvedCfg);

  // 1) ONE roll per box for jackpot
  const jackpot = rng() * 100 < eff.jackpotPct;

  // 2) Family by weight
  const familyEntries = Object.entries(eff.familyWeights).map(
    ([value, weight]) => ({ value, weight })
  );
  const defaultFamilies = Object.keys(
    DEFAULT_MYSTERY_BOX_FAMILY_WEIGHTS[row.content]
  );
  const family =
    pickWeightedEntry(familyEntries, rng) ?? defaultFamilies[0] ?? 'wp';

  // 3) Tier by pool weights (module tiers above 4 become 4)
  const maxTier = row.content === 'module' ? 4 : 5;
  const tierPool = jackpot ? eff.jackpotTierWeights : eff.normalTierWeights;
  const tier = pickWeightedTier(tierPool, rng, maxTier);

  // 4) Item selection
  let itemKind: MysteryBoxRollItemKind;
  let itemId: string;

  if (row.content === 'nano') {
    itemKind = 'nano';
    itemId = `nano_t${tier}`;
  } else if (row.content === 'vat_tu') {
    const tpl = pickSupplyTemplate(family, tier, rng);
    if (!tpl) return null;
    itemKind = 'supply';
    itemId = tpl.id;
  } else if (row.content === 'module') {
    const modTier = Math.min(4, Math.max(1, tier));
    const eligible = ITEM_TEMPLATES.filter(
      (t) => t.slot === 'module' && t.tier === modTier
    );
    if (eligible.length === 0) return null;
    const weights = sanitizeModuleDropConfig(
      adminConfig?.moduleDrop
    ).effectWeights;
    const picked =
      pickEligibleModuleTemplate(eligible, weights, rng) ??
      eligible[Math.floor(rng() * eligible.length)] ??
      eligible[0];
    itemKind = 'module';
    itemId = picked.id;
  } else if (
    row.content === 'the_buff' ||
    (row.content === 'the' && family === 'buff')
  ) {
    const buffIdx = Math.min(
      BUFF_CARD_KINDS.length - 1,
      Math.max(0, Math.floor(rng() * BUFF_CARD_KINDS.length))
    );
    const buffKind = BUFF_CARD_KINDS[buffIdx];
    const buffTier = Math.min(5, Math.max(1, tier));
    itemKind = 'buff_card';
    itemId = getBuffCardId(buffKind, buffTier);
  } else {
    const cardKind: 'exp' | 'credit' | 'wp' =
      row.content === 'the_exp'
        ? 'exp'
        : row.content === 'the_credit'
          ? 'credit'
          : row.content === 'the_chien_cong'
            ? 'wp'
            : family === 'exp' || family === 'credit' || family === 'wp'
              ? family
              : 'wp';
    const val = getCardTierValue(cardKind, tier, adminConfig?.cardTiers);
    itemKind = 'value_card';
    itemId = makeCardId(cardKind, val);
  }

  // 5) Quantity
  let qty: number;
  if (row.content === 'module') {
    qty = 1;
  } else if (row.content === 'nano') {
    const range =
      resolvedCfg.nanoTierRanges?.[tier] ??
      DEFAULT_NANO_BOX_TIER_RANGES[tier] ??
      DEFAULT_NANO_BOX_TIER_RANGES[1];
    const min = Math.max(0, Math.floor(range.min));
    const max = Math.max(min, Math.floor(range.max));
    qty = min === max ? min : min + Math.floor(rng() * (max - min + 1));
  } else {
    const min = Math.max(0, Math.floor(eff.amountMin));
    const max = Math.max(min, Math.floor(eff.amountMax));
    qty = min === max ? min : min + Math.floor(rng() * (max - min + 1));
  }

  return {
    rowId: row.id,
    content: row.content,
    itemKind,
    jackpot,
    family,
    tier,
    itemId,
    qty,
  };
}

export function applyMysteryBoxRoll(
  pilot: PilotAccount,
  roll: MysteryBoxRollResult,
  cfg?: MysteryBoxesConfig | null,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  targetSectorId?: string | null
): ApplyMysteryBoxRollResult {
  const resolvedCfg = cfg
    ? cfg
    : adminConfig?.mysteryBoxes
      ? sanitizeMysteryBoxesConfig(adminConfig.mysteryBoxes)
      : DEFAULT_MYSTERY_BOXES_CONFIG;

  const rolledQty = Math.max(0, Math.floor(roll.qty));

  if (roll.itemKind === 'nano') {
    const isOperationalAllied = (sid: string | null | undefined) => {
      if (!sid) return false;
      const st = pilot.baseStates?.[sid];
      return Boolean(st && st.faction === 'allied' && st.status === 'operational');
    };
    const capitalId = getMapNodes().find(
      (n) => n.baseType === 'capital' && isOperationalAllied(n.id)
    )?.id;
    const resolvedBaseId = isOperationalAllied(targetSectorId)
      ? targetSectorId!
      : isOperationalAllied(capitalId)
        ? capitalId!
        : Object.keys(pilot.baseStates ?? {}).find(isOperationalAllied) ?? null;

    if (!resolvedBaseId || !isNanoEnabled(adminConfig?.baseLife)) {
      return {
        pilot,
        granted: {
          itemKind: 'nano',
          itemId: roll.itemId,
          family: roll.family,
          tier: roll.tier,
          jackpot: roll.jackpot,
          qty: 0,
          rolledQty,
          lostQty: rolledQty,
        },
        soldForCredit: 0,
        createdItems: [],
      };
    }

    const overflowRes = creditBaseNmWithOverflow(
      pilot,
      resolvedBaseId,
      rolledQty,
      Math.max(0, Math.floor(pilot.campaignMonth ?? 0)),
      Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0)),
      adminConfig
    );
    const soldNm = Math.max(0, Math.floor(overflowRes.soldNm ?? 0));
    const keptNm = Math.max(0, rolledQty - soldNm);
    return {
      pilot: overflowRes.pilot,
      granted: {
        itemKind: 'nano',
        itemId: roll.itemId,
        family: roll.family,
        tier: roll.tier,
        jackpot: roll.jackpot,
        qty: keptNm,
        rolledQty,
        lostQty: soldNm,
        nanoBaseId: resolvedBaseId,
        nanoSold: soldNm,
        nanoSoldCr: Math.max(0, Math.round(overflowRes.crToBase ?? 0)),
      },
      // Nano overflow is credited to the base market, NEVER to the commander wallet.
      soldForCredit: 0,
      createdItems: [],
    };
  }

  if (roll.itemKind === 'supply') {
    const cap = getSupplyStackCap(adminConfig);
    const res = addSupplyWithOverflow(
      pilot.consumables ?? [],
      roll.itemId,
      rolledQty,
      cap
    );
    let soldForCredit = 0;
    if (res.lost > 0 && resolvedCfg.overflow === 'sell') {
      const tpl = getSupplyTemplateById(roll.itemId);
      const unitSell = tpl ? getSupplySellPrice(tpl, adminConfig) : 0;
      soldForCredit = res.lost * unitSell;
    }
    const nextPilot: PilotAccount = {
      ...pilot,
      consumables: res.consumables,
      credits: pilot.credits + soldForCredit,
    };
    return {
      pilot: nextPilot,
      granted: {
        itemKind: 'supply',
        itemId: roll.itemId,
        family: roll.family,
        tier: roll.tier,
        jackpot: roll.jackpot,
        qty: res.added,
        rolledQty,
        lostQty: res.lost,
      },
      soldForCredit,
      createdItems: [],
    };
  }

  if (roll.itemKind === 'module') {
    const count = Math.max(1, rolledQty);
    const created: ItemInstance[] = [];
    for (let i = 0; i < count; i++) {
      created.push(
        generateItemInstance(
          {
            templateId: roll.itemId,
            itemLevels: adminConfig?.itemLevels,
            isNew: true,
          },
          rng
        )
      );
    }
    const nextPilot: PilotAccount = {
      ...pilot,
      inventory: [...created, ...(pilot.inventory ?? [])],
    };
    return {
      pilot: nextPilot,
      granted: {
        itemKind: 'module',
        itemId: roll.itemId,
        family: roll.family,
        tier: roll.tier,
        jackpot: roll.jackpot,
        qty: created.length,
        rolledQty: count,
        lostQty: 0,
        instanceIds: created.map((it) => it.instanceId),
      },
      soldForCredit: 0,
      createdItems: created,
    };
  }

  if (roll.itemKind === 'buff_card') {
    const prevQty = pilot.buffCards?.[roll.itemId] ?? 0;
    const nextPilot = grantBuffCardToPilot(pilot, roll.itemId, rolledQty);
    const nextQty = nextPilot.buffCards?.[roll.itemId] ?? 0;
    const added = Math.max(0, nextQty - prevQty);
    const lost = Math.max(0, rolledQty - added);
    return {
      pilot: nextPilot,
      granted: {
        itemKind: 'buff_card',
        itemId: roll.itemId,
        family: roll.family,
        tier: roll.tier,
        jackpot: roll.jackpot,
        qty: added,
        rolledQty,
        lostQty: lost,
      },
      soldForCredit: 0,
      createdItems: [],
    };
  }

  // value_card
  const prevQty = pilot.cards?.[roll.itemId] ?? 0;
  const nextCards = addOwnedCard(
    pilot.cards ?? {},
    roll.itemId,
    rolledQty
  );
  const nextQty = nextCards[roll.itemId] ?? 0;
  const added = Math.max(0, nextQty - prevQty);
  const lost = Math.max(0, rolledQty - added);
  const nextPilot: PilotAccount = {
    ...pilot,
    cards: nextCards,
  };
  return {
    pilot: nextPilot,
    granted: {
      itemKind: 'value_card',
      itemId: roll.itemId,
      family: roll.family,
      tier: roll.tier,
      jackpot: roll.jackpot,
      qty: added,
      rolledQty,
      lostQty: lost,
    },
    soldForCredit: 0,
    createdItems: [],
  };
}
