import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BuyIntelItemResult,
  IntelMerchantItem,
  IntelMerchantItemKind,
  NationIntelMerchantConfig,
  NationLedgerEntry,
  PilotAccount,
  PilotIntelMerchantState,
  SummonIntelMerchantResult,
  SummonIntelMerchantStatus,
  WorldNewsEntry,
} from '../types/game';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import {
  countFactionBases,
  getEnemyIntelLevel,
  type EnemyIntelLevel,
} from './enemyFaction';
import { getActiveModifiers, type EventEvalContext } from './events';
import {
  getSectorFaction,
  mergeVisibleUnlockedSectors,
  neighbours,
} from './frontline';
import { sanitizeNationConfig, sanitizeIntelMerchantConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';

export const INTEL_MERCHANT_NEWS_SECTOR_ID = 'intel_merchant';

const VALID_ITEM_KINDS: ReadonlySet<IntelMerchantItemKind> = new Set([
  'l2',
  'l3',
  'leader',
]);

function clampInt(n: number, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function randInt(rng: () => number, min: number, max: number): number {
  const lo = Math.floor(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  const r = Number.isFinite(rng()) ? Math.max(0, Math.min(0.999999999, rng())) : 0;
  return lo + Math.floor(r * (hi - lo + 1));
}

function randPct(rng: () => number): number {
  const r = Number.isFinite(rng()) ? Math.max(0, Math.min(0.999999999, rng())) : 0;
  return r * 100;
}

function appendWorldNewsToPilot(
  existing: readonly WorldNewsEntry[] | undefined,
  entries: readonly WorldNewsEntry[],
  newsSize: number
): WorldNewsEntry[] | undefined {
  if (entries.length === 0) {
    return existing ? [...existing] : undefined;
  }
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) return [];
  const merged = [...(existing ?? []), ...entries];
  return merged.length > cap ? merged.slice(merged.length - cap) : merged;
}

export function sanitizePilotIntelMerchant(
  raw: unknown
): PilotIntelMerchantState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotIntelMerchantState>;

  const lastRollDay =
    typeof src.lastRollDay === 'number' && Number.isFinite(src.lastRollDay)
      ? clampInt(src.lastRollDay, 0)
      : 0;

  const optDay = (v: unknown): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0
      ? Math.floor(v)
      : undefined;

  const arrivedDay = optDay(src.arrivedDay);
  const leaveDay = optDay(src.leaveDay);
  const pauseUntilDay = optDay(src.pauseUntilDay);
  const lastSummonDay = optDay(src.lastSummonDay);

  const rawItems = Array.isArray(src.items) ? src.items : [];
  const items: IntelMerchantItem[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const it = rawItems[i];
    if (!it || typeof it !== 'object') continue;
    const item = it as Partial<IntelMerchantItem>;
    if (
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.kind !== 'string' ||
      !VALID_ITEM_KINDS.has(item.kind as IntelMerchantItemKind)
    ) {
      continue;
    }
    const priceCr =
      typeof item.priceCr === 'number' && Number.isFinite(item.priceCr)
        ? Math.max(0, Math.round(item.priceCr))
        : 0;
    const priceWp =
      typeof item.priceWp === 'number' && Number.isFinite(item.priceWp)
        ? Math.max(0, Math.round(item.priceWp))
        : 0;
    const sectorId =
      typeof item.sectorId === 'string' && item.sectorId.trim().length > 0
        ? item.sectorId.trim()
        : undefined;
    const hops = optDay(item.hops);
    items.push({
      id: item.id.trim(),
      kind: item.kind as IntelMerchantItemKind,
      ...(sectorId !== undefined ? { sectorId } : {}),
      ...(hops !== undefined ? { hops } : {}),
      priceCr,
      priceWp,
      ...(item.sold === true ? { sold: true } : {}),
    });
  }

  return {
    lastRollDay,
    ...(arrivedDay !== undefined ? { arrivedDay } : {}),
    ...(leaveDay !== undefined ? { leaveDay } : {}),
    ...(pauseUntilDay !== undefined ? { pauseUntilDay } : {}),
    ...(lastSummonDay !== undefined ? { lastSummonDay } : {}),
    ...(src.inBattle === true ? { inBattle: true } : {}),
    items,
  };
}

export function isIntelMerchantPresent(
  state?: PilotIntelMerchantState | null
): boolean {
  return Boolean(
    state &&
      typeof state.arrivedDay === 'number' &&
      Number.isFinite(state.arrivedDay) &&
      typeof state.leaveDay === 'number' &&
      Number.isFinite(state.leaveDay)
  );
}

export function computeIntelMerchantAppearChance(
  cfg: NationIntelMerchantConfig,
  heldAlliedBases: number
): number {
  const held = Math.max(0, heldAlliedBases);
  const bonus = Math.min(
    Math.max(0, cfg.bonusCapPct),
    Math.max(0, cfg.bonusPerHeldBasePct) * held
  );
  return Math.max(0, Math.min(100, cfg.appearChancePctPerDay + bonus));
}

export function computeIntelMerchantWeights(
  cfg: NationIntelMerchantConfig,
  heldAlliedBases: number
): { l2: number; l3: number; leader: number } {
  const held = Math.max(0, heldAlliedBases);
  const rawShift = Math.min(
    Math.max(0, cfg.shiftCapPts),
    Math.max(0, cfg.shiftPerHeldBasePts) * held
  );
  const taken = Math.min(cfg.weights.l2, Math.max(0, rawShift));
  const addL3 = (taken * 2) / 3;
  const addLeader = taken / 3;
  return {
    l2: Math.max(0, cfg.weights.l2 - taken),
    l3: Math.max(0, cfg.weights.l3 + addL3),
    leader: Math.max(0, cfg.weights.leader + addLeader),
  };
}

/**
 * Computes BFS hop distance (1..maxHops) from the nearest allied base for each sector.
 */
export function getHostileBaseHopsFromAllied(
  pilot: Pick<PilotAccount, 'baseStates'>,
  maxHops: number
): Map<string, number> {
  const hopsMap = new Map<string, number>();
  const cap = Math.max(0, Math.floor(maxHops));
  if (cap === 0) return hopsMap;

  const nodes = getMapNodes();
  const sectorIds =
    nodes.length > 0 ? nodes.map((n) => n.id) : Object.keys(pilot.baseStates ?? {});
  const visited = new Set<string>();
  const queue: Array<{ id: string; hops: number }> = [];

  for (const id of sectorIds) {
    if (getSectorFaction(pilot, id) === 'allied') {
      visited.add(id);
      queue.push({ id, hops: 0 });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.hops >= cap) continue;
    for (const nid of neighbours(cur.id)) {
      if (visited.has(nid)) continue;
      visited.add(nid);
      const nextHops = cur.hops + 1;
      hopsMap.set(nid, nextHops);
      queue.push({ id: nid, hops: nextHops });
    }
  }

  return hopsMap;
}

function rollWeightedKind(
  weights: { l2: number; l3: number; leader: number },
  allowLeader: boolean,
  rng: () => number
): IntelMerchantItemKind | null {
  const l2 = Math.max(0, weights.l2);
  const l3 = Math.max(0, weights.l3);
  const leader = allowLeader ? Math.max(0, weights.leader) : 0;
  const total = l2 + l3 + leader;
  if (total <= 0) {
    return allowLeader ? 'leader' : 'l3';
  }
  const r =
    (Number.isFinite(rng()) ? Math.max(0, Math.min(0.999999999, rng())) : 0) *
    total;
  if (r < l2) return 'l2';
  if (r < l2 + l3) return 'l3';
  return allowLeader ? 'leader' : 'l3';
}

function upgradeKindOnce(
  kind: IntelMerchantItemKind,
  allowLeader: boolean
): IntelMerchantItemKind {
  if (kind === 'l2') return 'l3';
  if (kind === 'l3') return allowLeader ? 'leader' : 'l3';
  return 'leader';
}

function computeItemPrices(
  cfg: NationIntelMerchantConfig,
  kind: IntelMerchantItemKind
): { priceCr: number; priceWp: number } {
  const mult =
    kind === 'l3' ? cfg.multL3 : kind === 'leader' ? cfg.multLeader : 1;
  return {
    priceCr: Math.max(0, Math.round(cfg.basePriceCr * mult)),
    priceWp: Math.max(0, Math.round(cfg.basePriceWp * mult)),
  };
}

export type MerchantAdminConfigInput = Pick<
  AdminConfig,
  'nation' | 'baseLife' | 'events' | 'eventCaps' | 'eventTimezone' | 'worldTime'
>;

function spawnMerchantStock(
  pilot: PilotAccount,
  day: number,
  cfg: NationIntelMerchantConfig,
  adminCfg: MerchantAdminConfigInput | null | undefined,
  rng: () => number,
  minItems = 0
): IntelMerchantItem[] {
  let n = randInt(rng, cfg.itemsMin, cfg.itemsMax);
  if (cfg.peakChancePct > 0 && randPct(rng) < cfg.peakChancePct) {
    n += randInt(rng, cfg.peakExtraMin, cfg.peakExtraMax);
  }

  const pilotAtDay: PilotAccount = {
    ...pilot,
    worldClock: {
      ...pilot.worldClock,
      worldDay: day,
    },
  };

  const eventCtx: EventEvalContext = {
    pilot: pilotAtDay,
    adminConfig: adminCfg as AdminConfig | null | undefined,
    worldDay: day,
  };
  const extraMod = getActiveModifiers('merchantExtraItems', 'player', eventCtx);
  const extraCap = Math.max(0, Math.floor(extraMod.percent));
  if (extraCap > 0) {
    n += randInt(rng, 1, extraCap);
  }

  if (minItems > 0) {
    n = Math.max(Math.floor(minItems), n);
  }
  if (n <= 0) return [];

  const upgradeMod = getActiveModifiers('merchantUpgradePct', 'player', eventCtx);
  const upgradePct = Math.max(0, Math.min(100, upgradeMod.percent));

  const { alliedCount } = countFactionBases(pilot.baseStates);
  const weights = computeIntelMerchantWeights(cfg, alliedCount);
  const hopsMap = getHostileBaseHopsFromAllied(pilot, cfg.maxHops);

  const hasEnemyFaction = Boolean(pilot.enemyFaction);
  let hasLeaderItem = false;
  const usedSectorIds = new Set<string>();
  const items: IntelMerchantItem[] = [];

  for (let i = 0; i < n; i += 1) {
    const canOfferLeader = hasEnemyFaction && !hasLeaderItem;
    let kind = rollWeightedKind(weights, canOfferLeader, rng);
    if (!kind) continue;

    if (upgradePct > 0 && randPct(rng) < upgradePct) {
      kind = upgradeKindOnce(kind, canOfferLeader);
    }

    if (kind === 'leader') {
      if (!canOfferLeader) {
        continue;
      }
      hasLeaderItem = true;
      const { priceCr, priceWp } = computeItemPrices(cfg, 'leader');
      items.push({
        id: `merchant_${day}_${i}_leader`,
        kind: 'leader',
        priceCr,
        priceWp,
      });
      continue;
    }

    const itemLevel: EnemyIntelLevel = kind === 'l3' ? 3 : 2;
    const candidates: Array<{ sectorId: string; hops: number }> = [];

    for (const [sectorId, hops] of hopsMap.entries()) {
      if (hops < 1 || hops > cfg.maxHops) continue;
      if (usedSectorIds.has(sectorId)) continue;
      if (getSectorFaction(pilot, sectorId) !== 'hostile') continue;
      const runtime = pilot.baseStates?.[sectorId];
      if (!runtime?.life) continue;
      const node = getMapNodeById(sectorId);
      if (node?.baseType === 'capital') {
        continue;
      }
      if (getEnemyIntelLevel(pilotAtDay, sectorId) >= itemLevel) continue;
      candidates.push({ sectorId, hops });
    }

    if (candidates.length === 0) {
      continue;
    }

    const picked = candidates[randInt(rng, 0, candidates.length - 1)];
    usedSectorIds.add(picked.sectorId);
    const { priceCr, priceWp } = computeItemPrices(cfg, kind);
    items.push({
      id: `merchant_${day}_${i}_${picked.sectorId}`,
      kind,
      sectorId: picked.sectorId,
      hops: picked.hops,
      priceCr,
      priceWp,
    });
  }

  return items;
}

export interface AdvanceIntelMerchantOptions {
  battleEnded?: boolean;
  fallbackStartDay?: number;
}

export interface AdvanceIntelMerchantResult {
  pilot: PilotAccount;
  changed: boolean;
  spawned: boolean;
  left: boolean;
  news: WorldNewsEntry[];
}

export function advanceIntelMerchantToDay(
  pilot: PilotAccount,
  day: number,
  adminCfg?: MerchantAdminConfigInput | null,
  rng: () => number = Math.random,
  battleActive = false,
  opts?: AdvanceIntelMerchantOptions
): AdvanceIntelMerchantResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  if (!nationCfg.switches.intelMerchant) {
    return {
      pilot,
      changed: false,
      spawned: false,
      left: false,
      news: [],
    };
  }

  const cfg = sanitizeIntelMerchantConfig(nationCfg.intelMerchant);
  const lifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const maxCatchUp = Math.max(1, Math.floor(lifeCfg.maxCatchUpDays || 30));
  const targetDay = Math.max(0, Math.floor(day));

  const sanitizedExisting = sanitizePilotIntelMerchant(pilot.intelMerchant);
  const pilotWorldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const defaultLastRoll =
    opts?.fallbackStartDay !== undefined
      ? Math.min(targetDay, Math.max(0, Math.floor(opts.fallbackStartDay)))
      : pilotWorldDay < targetDay
        ? pilotWorldDay
        : targetDay > 0
          ? targetDay - 1
          : 0;

  let state: PilotIntelMerchantState = sanitizedExisting
    ? {
        ...sanitizedExisting,
        items: sanitizedExisting.items.map((it) => ({ ...it })),
      }
    : {
        lastRollDay: defaultLastRoll,
        items: [],
      };

  const news: WorldNewsEntry[] = [];
  let spawned = false;
  let left = false;

  const prevInBattle = state.inBattle === true;
  const battleJustEnded =
    !battleActive && (Boolean(opts?.battleEnded) || prevInBattle);

  // If battle ended, guarantee at least minStayAfterBattleDays before checking expiry.
  if (battleJustEnded && isIntelMerchantPresent(state)) {
    state.leaveDay = Math.max(
      state.leaveDay ?? targetDay,
      targetDay + cfg.minStayAfterBattleDays
    );
    delete state.inBattle;
  }

  const elapsed = Math.max(0, targetDay - state.lastRollDay);
  const daysToProcess = Math.min(elapsed, maxCatchUp);
  const startDay = targetDay - daysToProcess + 1;

  if (battleActive) {
    // Merchant NEVER leaves while battle is active, even past leaveDay or sold out.
    if (isIntelMerchantPresent(state)) {
      state.inBattle = true;
    }
    state.lastRollDay = Math.max(state.lastRollDay, targetDay);
  } else {
    // Process any leave check immediately even if 0 days elapsed (e.g., battle just ended or all sold).
    if (daysToProcess === 0 && isIntelMerchantPresent(state)) {
      const allSold = state.items.every((it) => it.sold === true);
      if (allSold || targetDay > (state.leaveDay ?? targetDay)) {
        const leaveAnchor = allSold ? targetDay : state.leaveDay ?? targetDay;
        state = {
          lastRollDay: targetDay,
          pauseUntilDay: leaveAnchor + cfg.pauseDays,
          ...(state.lastSummonDay !== undefined
            ? { lastSummonDay: state.lastSummonDay }
            : {}),
          items: [],
        };
        left = true;
        news.push({
          day: targetDay,
          kind: 'intel',
          sectorId: INTEL_MERCHANT_NEWS_SECTOR_ID,
          params: { event: allSold ? 'sold_out' : 'left' },
        });
      }
    }

    for (let d = startDay; d <= targetDay; d += 1) {
      if (isIntelMerchantPresent(state)) {
        const allSold = state.items.every((it) => it.sold === true);
        if (allSold || d > (state.leaveDay ?? d)) {
          const leaveAnchor = allSold ? d : state.leaveDay ?? d;
          state = {
            lastRollDay: d,
            pauseUntilDay: leaveAnchor + cfg.pauseDays,
            ...(state.lastSummonDay !== undefined
              ? { lastSummonDay: state.lastSummonDay }
              : {}),
            items: [],
          };
          left = true;
          news.push({
            day: d,
            kind: 'intel',
            sectorId: INTEL_MERCHANT_NEWS_SECTOR_ID,
            params: { event: allSold ? 'sold_out' : 'left' },
          });
          // Same day after leaving is inside pause unless pauseDays === 0.
        } else {
          state.lastRollDay = d;
          continue;
        }
      }

      if (
        state.pauseUntilDay !== undefined &&
        d < state.pauseUntilDay
      ) {
        state.lastRollDay = d;
        continue;
      }

      const { alliedCount } = countFactionBases(pilot.baseStates);
      const chancePct = computeIntelMerchantAppearChance(cfg, alliedCount);
      if (chancePct > 0 && randPct(rng) < chancePct) {
        const stock = spawnMerchantStock(pilot, d, cfg, adminCfg, rng);
        if (stock.length > 0) {
          state = {
            lastRollDay: d,
            arrivedDay: d,
            leaveDay: d + cfg.stayDays,
            ...(state.lastSummonDay !== undefined
              ? { lastSummonDay: state.lastSummonDay }
              : {}),
            items: stock,
          };
          spawned = true;
          news.push({
            day: d,
            kind: 'intel',
            sectorId: INTEL_MERCHANT_NEWS_SECTOR_ID,
            params: { event: 'arrived', stayDays: cfg.stayDays },
          });
          continue;
        }
      }

      state.lastRollDay = d;
    }

    if (state.lastRollDay < targetDay) {
      state.lastRollDay = targetDay;
    }
    delete state.inBattle;
  }

  const nextNews = appendWorldNewsToPilot(pilot.worldNews, news, lifeCfg.newsSize);
  const nextPilot: PilotAccount = {
    ...pilot,
    intelMerchant: state,
    ...(news.length > 0 ? { worldNews: nextNews } : {}),
  };

  return {
    pilot: nextPilot,
    changed: true,
    spawned,
    left,
    news,
  };
}

export function applyBuyIntelItem(
  pilot: PilotAccount,
  itemId: string,
  payer: 'commander' | 'nation',
  adminCfg?: MerchantAdminConfigInput | null
): BuyIntelItemResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  if (!nationCfg.switches.intelMerchant) {
    return { ok: false, reason: 'switch_off' };
  }

  const cfg = sanitizeIntelMerchantConfig(nationCfg.intelMerchant);
  const lifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const cur = sanitizePilotIntelMerchant(pilot.intelMerchant);
  if (
    !cur ||
    cur.arrivedDay === undefined ||
    cur.leaveDay === undefined ||
    (!cur.inBattle && day > cur.leaveDay)
  ) {
    return { ok: false, reason: 'gone' };
  }

  const idx = cur.items.findIndex((it) => it.id === itemId);
  if (idx < 0) {
    return { ok: false, reason: 'not_found' };
  }
  const item = cur.items[idx];
  if (item.sold) {
    return { ok: false, reason: 'sold' };
  }

  const costCr = Math.max(0, Math.round(item.priceCr));
  const costWp = Math.max(0, Math.round(item.priceWp));

  if (payer === 'commander') {
    const curCr = Math.max(0, Math.floor(pilot.credits ?? 0));
    const curWp = Math.max(0, Math.floor(pilot.warPoints ?? 0));
    if (curCr < costCr) return { ok: false, reason: 'no_cr' };
    if (curWp < costWp) return { ok: false, reason: 'no_wp' };
  } else {
    const curFund = Math.max(0, Math.floor(pilot.nationFund ?? 0));
    const curNationWp = Math.max(0, Math.floor(pilot.nationWp ?? 0));
    if (curFund < costCr) return { ok: false, reason: 'no_cr' };
    if (curNationWp < costWp) return { ok: false, reason: 'no_wp' };
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: { ...(pilot.baseStates ?? {}) },
  };

  if (payer === 'commander') {
    nextPilot.credits = Math.max(0, Math.round((pilot.credits ?? 0) - costCr));
    nextPilot.warPoints = Math.max(
      0,
      Math.round((pilot.warPoints ?? 0) - costWp)
    );
  } else {
    nextPilot.nationFund = Math.max(
      0,
      Math.round((pilot.nationFund ?? 0) - costCr)
    );
    nextPilot.nationWp = Math.max(
      0,
      Math.round((pilot.nationWp ?? 0) - costWp)
    );
    const ledgerEntries: NationLedgerEntry[] = [];
    if (costCr > 0) {
      ledgerEntries.push({
        day,
        kind: 'merchant',
        amount: -costCr,
        ...(item.sectorId ? { sectorId: item.sectorId } : {}),
      });
    }
    if (costWp > 0) {
      ledgerEntries.push({
        day,
        kind: 'merchant',
        currency: 'wp',
        amount: -costWp,
        ...(item.sectorId ? { sectorId: item.sectorId } : {}),
      });
    }
    if (ledgerEntries.length > 0) {
      nextPilot.nationLedger = appendNationLedger(
        pilot.nationLedger,
        ledgerEntries,
        nationCfg.ledgerSize
      );
    }
  }

  if (item.kind === 'leader') {
    if (nextPilot.enemyFaction) {
      nextPilot.enemyFaction = {
        ...nextPilot.enemyFaction,
        leaderIntelUntil: Math.max(
          nextPilot.enemyFaction.leaderIntelUntil ?? 0,
          day + cfg.durationDays.leader
        ),
      };
    }
  } else if (item.sectorId) {
    const secId = item.sectorId;
    const prevBase = nextPilot.baseStates[secId];
    if (prevBase?.life) {
      const nextLife = { ...prevBase.life };
      if (item.kind === 'l3') {
        nextLife.intelUntil = Math.max(
          nextLife.intelUntil ?? 0,
          day + cfg.durationDays.l3
        );
      } else {
        nextLife.intelLv2Until = Math.max(
          nextLife.intelLv2Until ?? 0,
          day + cfg.durationDays.l2
        );
      }
      nextPilot.baseStates[secId] = {
        ...prevBase,
        life: nextLife,
      };
      nextPilot.unlockedSectorIds = mergeVisibleUnlockedSectors(nextPilot);
    }
  }

  const soldItem: IntelMerchantItem = { ...item, sold: true };
  const nextItems = cur.items.map((it, i) => (i === idx ? soldItem : it));
  const allSold = nextItems.every((it) => it.sold === true);

  if (allSold && !cur.inBattle) {
    nextPilot.intelMerchant = {
      lastRollDay: Math.max(cur.lastRollDay, day),
      pauseUntilDay: day + cfg.pauseDays,
      ...(cur.lastSummonDay !== undefined
        ? { lastSummonDay: cur.lastSummonDay }
        : {}),
      items: [],
    };
    nextPilot.worldNews = appendWorldNewsToPilot(
      nextPilot.worldNews,
      [
        {
          day,
          kind: 'intel',
          sectorId: INTEL_MERCHANT_NEWS_SECTOR_ID,
          params: { event: 'sold_out' },
        },
      ],
      lifeCfg.newsSize
    );
  } else {
    nextPilot.intelMerchant = {
      ...cur,
      items: nextItems,
    };
  }

  return {
    ok: true,
    pilot: nextPilot,
    item: soldItem,
  };
}

export function getSummonStatus(
  pilot: Pick<PilotAccount, 'intelMerchant'>,
  day: number,
  adminCfg?: MerchantAdminConfigInput | null
): SummonIntelMerchantStatus {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const cfg = sanitizeIntelMerchantConfig(nationCfg.intelMerchant);
  const rawDpm = adminCfg?.worldTime?.daysPerMonth;
  const daysPerMonth =
    typeof rawDpm === 'number' && Number.isFinite(rawDpm) && rawDpm >= 1
      ? Math.max(1, Math.floor(rawDpm))
      : 30;
  const cooldownDays = Math.max(
    0,
    Math.round(cfg.summon.cooldownMonths * daysPerMonth)
  );
  const lastSummonDay = sanitizePilotIntelMerchant(
    pilot.intelMerchant
  )?.lastSummonDay;
  if (lastSummonDay === undefined || cooldownDays <= 0) {
    return { ready: true, daysLeft: 0 };
  }
  const curDay = Math.max(0, Math.floor(day));
  const readyAt = lastSummonDay + cooldownDays;
  const daysLeft = Math.max(0, readyAt - curDay);
  return {
    ready: daysLeft === 0,
    daysLeft,
  };
}

export function applySummonIntelMerchant(
  pilot: PilotAccount,
  day: number,
  adminCfg?: MerchantAdminConfigInput | null,
  rng: () => number = Math.random
): SummonIntelMerchantResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  if (!nationCfg.switches.intelMerchant) {
    return { ok: false, reason: 'switch_off' };
  }
  const cfg = sanitizeIntelMerchantConfig(nationCfg.intelMerchant);
  if (!cfg.summon.enabled) {
    return { ok: false, reason: 'disabled' };
  }

  const cur = sanitizePilotIntelMerchant(pilot.intelMerchant);
  if (isIntelMerchantPresent(cur)) {
    return { ok: false, reason: 'present' };
  }

  const curDay = Math.max(0, Math.floor(day));
  const status = getSummonStatus(pilot, curDay, adminCfg);
  if (!status.ready) {
    return {
      ok: false,
      reason: 'cooldown',
      daysLeft: status.daysLeft,
    };
  }

  const stock = spawnMerchantStock(
    pilot,
    curDay,
    cfg,
    adminCfg,
    rng,
    cfg.summon.minItems
  );
  if (stock.length === 0) {
    // Still honor rule: if 0 targets exist, no spawn and don't burn summon cooldown.
    return { ok: false, reason: 'disabled' };
  }

  const lifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const nextMerchant: PilotIntelMerchantState = {
    lastRollDay: Math.max(cur?.lastRollDay ?? 0, curDay),
    arrivedDay: curDay,
    leaveDay: curDay + cfg.stayDays,
    lastSummonDay: curDay,
    items: stock,
  };

  const nextPilot: PilotAccount = {
    ...pilot,
    intelMerchant: nextMerchant,
    worldNews: appendWorldNewsToPilot(
      pilot.worldNews,
      [
        {
          day: curDay,
          kind: 'intel',
          sectorId: INTEL_MERCHANT_NEWS_SECTOR_ID,
          params: { event: 'arrived', stayDays: cfg.stayDays },
        },
      ],
      lifeCfg.newsSize
    ),
  };

  return {
    ok: true,
    pilot: nextPilot,
  };
}
