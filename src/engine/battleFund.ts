import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BattleFundSummary,
  BattleKind,
  NationLedgerEntry,
  NationWpExchangeConfig,
  PilotAccount,
  SectorDefinition,
  WpExchangeResult,
  WpExchangeStatus,
} from '../types/game';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeNanoConfig,
} from './baseLifeConfig';
import { getEffectiveBaseTier } from './baseBuildingsEngine';
import { initEnemyFactionState } from './enemyFaction';
import { getSectorFaction, neighbours } from './frontline';
import {
  computeBattleNmLoot,
  creditBaseNmWithOverflow,
  recordNmMonthDelta,
} from './nanoMaterial';
import { DEFAULT_NATION_CONFIG, sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';

export interface ApplyBattleFundInput {
  sectorId: string;
  kind: BattleKind;
  valueCr: number;
  valueWp: number;
  won: boolean;
  retreated: boolean;
  /** P2-2 ITEM 3: Defeated opposing unit levels for NM battle loot. */
  enemyLevels?: readonly number[];
}

export interface ApplyBattleFundResult {
  pilot: PilotAccount;
  summary?: BattleFundSummary;
}

function sortReceiverCandidates(
  pilot: Pick<PilotAccount, 'baseStates'>,
  candidates: string[]
): string[] {
  return [...candidates].sort((a, b) => {
    const lifeA = pilot.baseStates?.[a]?.life;
    const lifeB = pilot.baseStates?.[b]?.life;
    const tierA = lifeA ? getEffectiveBaseTier(lifeA) : 0;
    const tierB = lifeB ? getEffectiveBaseTier(lifeB) : 0;
    if (tierB !== tierA) return tierB - tierA;

    const levelA = getMapNodeById(a)?.baseLevel ?? 0;
    const levelB = getMapNodeById(b)?.baseLevel ?? 0;
    if (levelB !== levelA) return levelB - levelA;

    return a.localeCompare(b);
  });
}

/**
 * Resolves which base of `faction` receives battle-fund payouts after post-battle
 * consequences:
 * 1) `sectorId` itself if owned by `faction`
 * 2) Otherwise the direct neighbour of `faction` with highest `life.tier`, then
 *    highest map `baseLevel`, then deterministic ascending `id`
 * 3) For `faction === 'hostile'`, falls back to BFS nearest hostile base on the map
 *    (so enemy raid victories always credit the nearest hostile base)
 * 4) `null` if no matching base exists
 */
export function getBattleFundReceiver(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile' = 'allied'
): string | null {
  if (!sectorId) return null;
  if (getSectorFaction(pilot, sectorId) === faction) {
    return sectorId;
  }

  const directMatches = neighbours(sectorId).filter(
    (nid) => getSectorFaction(pilot, nid) === faction
  );
  if (directMatches.length > 0) {
    return sortReceiverCandidates(pilot, directMatches)[0];
  }

  if (faction !== 'hostile') return null;

  // BFS nearest hostile base by map hop distance
  const visited = new Set<string>([sectorId]);
  let frontier: string[] = [sectorId];
  while (frontier.length > 0) {
    const nextFrontier: string[] = [];
    const foundAtLayer: string[] = [];
    for (const u of frontier) {
      for (const nb of neighbours(u)) {
        if (visited.has(nb)) continue;
        visited.add(nb);
        if (getSectorFaction(pilot, nb) === faction) {
          foundAtLayer.push(nb);
        } else {
          nextFrontier.push(nb);
        }
      }
    }
    if (foundAtLayer.length > 0) {
      return sortReceiverCandidates(pilot, foundAtLayer)[0];
    }
    frontier = nextFrontier;
  }

  return null;
}

/**
 * Pays a share of won, non-retreated battles to the receiving allied base
 * (`life.fund` + `life.fundWp`) and taxes a share to the national treasury
 * (`pilot.nationFund` + `pilot.nationWp`) with monthly per-base caps and
 * same-day `battle_tax` ledger aggregation.
 *
 * Runs only when BOTH `adminCfg.nation.switches.battleFund` AND
 * `adminCfg.baseLife.switches.economy` are ON. Otherwise returns `{ pilot }`
 * untouched.
 */
function clampUnitRng(rng: () => number): number {
  const v = rng();
  if (!Number.isFinite(v)) return 0;
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function applyBattleFund(
  pilot: PilotAccount,
  input: ApplyBattleFundInput,
  adminCfg?: Pick<AdminConfig, 'nation' | 'baseLife'> | null,
  rng: () => number = Math.random
): ApplyBattleFundResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);

  if (
    !nationCfg.switches.battleFund ||
    !baseLifeCfg.switches.economy ||
    !input.won ||
    input.retreated
  ) {
    return { pilot };
  }

  const bfCfg = nationCfg.battleFund;
  const share = bfCfg.shareByKind[input.kind] ?? bfCfg.shareByKind.assault;
  const safeValCr =
    typeof input.valueCr === 'number' && Number.isFinite(input.valueCr)
      ? Math.max(0, input.valueCr)
      : 0;
  const safeValWp =
    typeof input.valueWp === 'number' && Number.isFinite(input.valueWp)
      ? Math.max(0, input.valueWp)
      : 0;

  const crPct =
    share.crMin === share.crMax
      ? share.crMin
      : share.crMin + clampUnitRng(rng) * (share.crMax - share.crMin);
  const wpPct =
    share.wpMin === share.wpMax
      ? share.wpMin
      : share.wpMin + clampUnitRng(rng) * (share.wpMax - share.wpMin);

  const rawCr = Math.round(safeValCr * (crPct / 100));
  const rawWp = Math.round(safeValWp * (wpPct / 100));

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));

  const receiverId = getBattleFundReceiver(pilot, input.sectorId);
  const receiverBase: BaseRuntimeState | undefined = receiverId
    ? pilot.baseStates?.[receiverId]
    : undefined;
  const receiverLife: BaseLifeState | undefined = receiverBase?.life;

  let baseCr = 0;
  let baseWp = 0;
  let taxCr = 0;
  let taxWp = 0;
  let capped = false;
  let summarySectorId: string | null = null;
  let nextBaseStates = pilot.baseStates;

  if (receiverId && receiverBase && receiverLife) {
    const prevBm = receiverLife.battleMonth;
    const bm =
      prevBm && prevBm.month === currentMonth
        ? prevBm
        : { month: currentMonth, cr: 0, wp: 0, n: 0 };

    const capCr = bfCfg.capCrPerBaseMonth;
    const capWp = bfCfg.capWpPerBaseMonth;
    const paidCr =
      capCr > 0 ? Math.min(rawCr, Math.max(0, capCr - bm.cr)) : rawCr;
    const paidWp =
      capWp > 0 ? Math.min(rawWp, Math.max(0, capWp - bm.wp)) : rawWp;
    capped = (capCr > 0 && paidCr < rawCr) || (capWp > 0 && paidWp < rawWp);

    taxCr = Math.round(paidCr * (bfCfg.taxCrPct / 100));
    taxWp = Math.round(paidWp * (bfCfg.taxWpPct / 100));
    baseCr = paidCr - taxCr;
    baseWp = paidWp - taxWp;
    summarySectorId = receiverId;

    const nextLife: BaseLifeState = {
      ...receiverLife,
      fund: receiverLife.fund + baseCr,
      fundWp: (receiverLife.fundWp ?? 0) + baseWp,
      battleMonth: {
        month: currentMonth,
        cr: bm.cr + paidCr,
        wp: bm.wp + paidWp,
        n: bm.n + 1,
      },
    };
    nextBaseStates = {
      ...pilot.baseStates,
      [receiverId]: {
        ...receiverBase,
        life: nextLife,
      },
    };
  } else {
    // No allied receiver or receiver has no life state -> all battle fund goes to nation
    taxCr = rawCr;
    taxWp = rawWp;
    baseCr = 0;
    baseWp = 0;
    capped = false;
    summarySectorId = null;
  }

  const ledgerEntries: NationLedgerEntry[] = [];
  const ledgerSectorId = summarySectorId ?? (input.sectorId || undefined);
  if (taxCr > 0) {
    ledgerEntries.push({
      day,
      kind: 'battle_tax',
      amount: taxCr,
      ...(ledgerSectorId ? { sectorId: ledgerSectorId } : {}),
      ...(baseCr > 0 ? { baseCr } : {}),
      ...(taxWp === 0 && baseWp > 0 ? { baseWp } : {}),
    });
  }
  if (taxWp > 0) {
    ledgerEntries.push({
      day,
      kind: 'battle_tax',
      amount: taxWp,
      currency: 'wp',
      ...(ledgerSectorId ? { sectorId: ledgerSectorId } : {}),
      ...(baseWp > 0 ? { baseWp } : {}),
      ...(taxCr === 0 && baseCr > 0 ? { baseCr } : {}),
    });
  }
  if (taxCr === 0 && taxWp === 0 && (baseCr > 0 || baseWp > 0)) {
    ledgerEntries.push({
      day,
      kind: 'battle_tax',
      amount: 0,
      ...(ledgerSectorId ? { sectorId: ledgerSectorId } : {}),
      ...(baseCr > 0 ? { baseCr } : {}),
      ...(baseWp > 0 ? { baseWp } : {}),
    });
  }

  const nextLedger =
    ledgerEntries.length > 0
      ? appendNationLedger(pilot.nationLedger, ledgerEntries, nationCfg.ledgerSize)
      : pilot.nationLedger;

  const nextNationFund =
    taxCr !== 0 ? (pilot.nationFund ?? 0) + taxCr : pilot.nationFund;
  const nextNationWp =
    taxWp !== 0 ? (pilot.nationWp ?? 0) + taxWp : pilot.nationWp;

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    ...(nextNationFund !== undefined ? { nationFund: nextNationFund } : {}),
    ...(nextNationWp !== undefined ? { nationWp: nextNationWp } : {}),
    ...(nextLedger !== undefined ? { nationLedger: nextLedger } : {}),
  };

  let baseNm = 0;
  const nanoCfg = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  if (
    nanoCfg.enabled &&
    receiverId &&
    receiverBase &&
    receiverLife &&
    Array.isArray(input.enemyLevels) &&
    input.enemyLevels.length > 0
  ) {
    const rawNm = computeBattleNmLoot(input.enemyLevels, nanoCfg, rng);
    baseNm = Math.max(0, Math.round(rawNm * (crPct / 100)));
    if (baseNm > 0) {
      const creditRes = creditBaseNmWithOverflow(
        nextPilot,
        receiverId,
        baseNm,
        currentMonth,
        day,
        adminCfg
      );
      nextPilot = creditRes.pilot;
      const updatedRec = nextPilot.baseStates?.[receiverId];
      if (updatedRec?.life) {
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [receiverId]: {
              ...updatedRec,
              life: {
                ...updatedRec.life,
                lastNmMonth: recordNmMonthDelta(updatedRec.life, currentMonth, {
                  loot: baseNm,
                }),
              },
            },
          },
        };
      }
    }
  }

  return {
    pilot: nextPilot,
    summary: {
      sectorId: summarySectorId,
      cr: baseCr,
      wp: baseWp,
      taxCr,
      taxWp,
      capped,
      ...(baseNm > 0 ? { nm: baseNm } : {}),
    },
  };
}

/**
 * FOE-ECON-1 ITEM 4: Mirror of `applyBattleFund` for hostile battle victories
 * (failed player assault on a hostile base, or enemy victory in a raid/defend).
 * Credits the nearest hostile base (`life.fund` + `life.fundWp`) and enemy
 * nation treasury (`enemyFaction.fund`) using the exact same share/tax/cap rules.
 */
export function applyEnemyBattleFund(
  pilot: PilotAccount,
  input: ApplyBattleFundInput,
  adminCfg?: Pick<AdminConfig, 'nation' | 'baseLife'> | null,
  rng: () => number = Math.random
): ApplyBattleFundResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const enemyEcon = nationCfg.enemy.economy;

  if (
    !nationCfg.switches.battleFund ||
    !baseLifeCfg.switches.economy ||
    !enemyEcon?.enabled ||
    !enemyEcon.battleFundEnabled ||
    !input.won ||
    input.retreated
  ) {
    return { pilot };
  }

  const bfCfg = nationCfg.battleFund;
  const share = bfCfg.shareByKind[input.kind] ?? bfCfg.shareByKind.assault;
  const safeValCr =
    typeof input.valueCr === 'number' && Number.isFinite(input.valueCr)
      ? Math.max(0, input.valueCr)
      : 0;
  const safeValWp =
    typeof input.valueWp === 'number' && Number.isFinite(input.valueWp)
      ? Math.max(0, input.valueWp)
      : 0;

  const crPct =
    share.crMin === share.crMax
      ? share.crMin
      : share.crMin + clampUnitRng(rng) * (share.crMax - share.crMin);
  const wpPct =
    share.wpMin === share.wpMax
      ? share.wpMin
      : share.wpMin + clampUnitRng(rng) * (share.wpMax - share.wpMin);

  const rawCr = Math.round(safeValCr * (crPct / 100));
  const rawWp = Math.round(safeValWp * (wpPct / 100));

  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));

  const receiverId = getBattleFundReceiver(pilot, input.sectorId, 'hostile');
  const receiverBase: BaseRuntimeState | undefined = receiverId
    ? pilot.baseStates?.[receiverId]
    : undefined;
  const receiverLife: BaseLifeState | undefined = receiverBase?.life;

  let baseCr = 0;
  let baseWp = 0;
  let taxCr = 0;
  let taxWp = 0;
  let capped = false;
  let summarySectorId: string | null = null;
  let nextBaseStates = pilot.baseStates;

  if (receiverId && receiverBase && receiverLife) {
    const prevBm = receiverLife.battleMonth;
    const bm =
      prevBm && prevBm.month === currentMonth
        ? prevBm
        : { month: currentMonth, cr: 0, wp: 0, n: 0 };

    const capCr = bfCfg.capCrPerBaseMonth;
    const capWp = bfCfg.capWpPerBaseMonth;
    const paidCr =
      capCr > 0 ? Math.min(rawCr, Math.max(0, capCr - bm.cr)) : rawCr;
    const paidWp =
      capWp > 0 ? Math.min(rawWp, Math.max(0, capWp - bm.wp)) : rawWp;
    capped = (capCr > 0 && paidCr < rawCr) || (capWp > 0 && paidWp < rawWp);

    taxCr = Math.round(paidCr * (bfCfg.taxCrPct / 100));
    taxWp = Math.round(paidWp * (bfCfg.taxWpPct / 100));
    baseCr = paidCr - taxCr;
    baseWp = paidWp - taxWp;
    summarySectorId = receiverId;

    const nextLife: BaseLifeState = {
      ...receiverLife,
      fund: receiverLife.fund + baseCr,
      fundWp: (receiverLife.fundWp ?? 0) + baseWp,
      battleMonth: {
        month: currentMonth,
        cr: bm.cr + paidCr,
        wp: bm.wp + paidWp,
        n: bm.n + 1,
      },
    };
    nextBaseStates = {
      ...pilot.baseStates,
      [receiverId]: {
        ...receiverBase,
        life: nextLife,
      },
    };
  } else {
    taxCr = rawCr;
    taxWp = rawWp;
    baseCr = 0;
    baseWp = 0;
    capped = false;
    summarySectorId = null;
  }

  let nextEnemyFaction = pilot.enemyFaction;
  if (taxCr !== 0 || taxWp !== 0) {
    const baseFoe =
      pilot.enemyFaction ??
      initEnemyFactionState({
        seed: pilot.name || 'DEFAULT_WORLD',
        baseStates: nextBaseStates,
        nationCfg,
        month: currentMonth,
      });
    const prevFund = Math.max(
      0,
      Math.round(baseFoe.fund ?? baseFoe.fundCr ?? 0)
    );
    const updatedFund = Math.max(0, Math.round(prevFund + taxCr));
    const updatedWp =
      taxWp !== 0
        ? Math.max(0, Math.round((baseFoe.fundWp ?? 0) + taxWp))
        : baseFoe.fundWp;
    nextEnemyFaction = {
      ...baseFoe,
      fund: updatedFund,
      ...(baseFoe.fundCr !== undefined ? { fundCr: updatedFund } : {}),
      ...(updatedWp !== undefined ? { fundWp: updatedWp } : {}),
    };
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    ...(nextEnemyFaction !== undefined
      ? { enemyFaction: nextEnemyFaction }
      : {}),
  };

  let baseNm = 0;
  const nanoCfg = sanitizeBaseLifeNanoConfig(baseLifeCfg.nano);
  if (
    nanoCfg.enabled &&
    receiverId &&
    receiverBase &&
    receiverLife &&
    Array.isArray(input.enemyLevels) &&
    input.enemyLevels.length > 0
  ) {
    const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
    const rawNm = computeBattleNmLoot(input.enemyLevels, nanoCfg, rng);
    baseNm = Math.max(0, Math.round(rawNm * (crPct / 100)));
    if (baseNm > 0) {
      const creditRes = creditBaseNmWithOverflow(
        nextPilot,
        receiverId,
        baseNm,
        currentMonth,
        day,
        adminCfg
      );
      nextPilot = creditRes.pilot;
      const updatedRec = nextPilot.baseStates?.[receiverId];
      if (updatedRec?.life) {
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [receiverId]: {
              ...updatedRec,
              life: {
                ...updatedRec.life,
                lastNmMonth: recordNmMonthDelta(updatedRec.life, currentMonth, {
                  loot: baseNm,
                }),
              },
            },
          },
        };
      }
    }
  }

  return {
    pilot: nextPilot,
    summary: {
      sectorId: summarySectorId,
      cr: baseCr,
      wp: baseWp,
      taxCr,
      taxWp,
      capped,
      ...(baseNm > 0 ? { nm: baseNm } : {}),
    },
  };
}

/**
 * Computes monthly WP -> CR exchange cap contributed by one base:
 * `row.base + row.perLevel * sector.baseLevel + row.perTier * (life?.tier ?? startTierByType)`
 * where `row = cfg.capital` when `sector.baseType === 'capital'` else `cfg.normal`.
 */
export function getBaseWpExchangeCap(
  sector: Pick<SectorDefinition, 'baseType' | 'baseLevel'>,
  state: Pick<BaseRuntimeState, 'life'> | undefined,
  cfg: NationWpExchangeConfig = DEFAULT_NATION_CONFIG.wpExchange,
  baseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  const row = sector.baseType === 'capital' ? cfg.capital : cfg.normal;
  const resolvedLife = baseLifeCfg
    ? sanitizeBaseLifeConfig(baseLifeCfg)
    : DEFAULT_BASE_LIFE_CONFIG;
  const fallbackTier = resolvedLife.startTierByType[sector.baseType] ?? 1;
  const tier = state?.life
    ? getEffectiveBaseTier(state.life, resolvedLife, sector.baseType)
    : fallbackTier;
  const level = Math.max(0, Math.floor(sector.baseLevel || 0));
  return Math.max(
    0,
    Math.round(row.base + row.perLevel * level + row.perTier * tier)
  );
}

/**
 * Computes total monthly WP -> CR exchange status across ALL currently held allied bases.
 */
export function getWpExchangeStatus(
  pilot: Pick<
    PilotAccount,
    'baseStates' | 'campaignMonth' | 'nationWp' | 'wpExchange'
  >,
  adminCfg?: Pick<AdminConfig, 'nation' | 'baseLife'> | null,
  nodes: readonly SectorDefinition[] = getMapNodes()
): WpExchangeStatus {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const wpExCfg = nationCfg.wpExchange;

  let rawSum = 0;
  for (const sector of nodes) {
    const state = pilot.baseStates?.[sector.id];
    const faction = state?.faction ?? sector.initialFaction;
    if (faction !== 'allied') continue;
    rawSum += getBaseWpExchangeCap(sector, state, wpExCfg, baseLifeCfg);
  }
  const ratio =
    typeof wpExCfg.totalCapRatio === 'number' &&
    Number.isFinite(wpExCfg.totalCapRatio)
      ? Math.max(0, wpExCfg.totalCapRatio)
      : 1;
  const cap = Math.max(0, Math.round(rawSum * ratio));

  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const used =
    pilot.wpExchange && pilot.wpExchange.month === currentMonth
      ? Math.max(0, Math.round(pilot.wpExchange.usedWp))
      : 0;
  const remaining = Math.max(0, cap - used);
  const rate = Math.max(0, Math.round(wpExCfg.rateCrPerWp));
  const nationWp = Math.max(0, Math.round(pilot.nationWp ?? 0));

  return {
    cap,
    used,
    remaining,
    rate,
    nationWp,
  };
}

export interface ExchangeNationWpEngineResult extends WpExchangeResult {
  pilot?: PilotAccount;
}

/**
 * One-way exchange from Nation WP (`pilot.nationWp`) into Nation CR (`pilot.nationFund`),
 * clamped by available `nationWp` and monthly remaining cap, and logged in `nationLedger`
 * as both `+CR` and `-WP` (`currency: 'wp'`). There is intentionally NO CR -> WP path.
 */
export function applyExchangeNationWp(
  pilot: PilotAccount,
  wp: number,
  adminCfg?: Pick<AdminConfig, 'nation' | 'baseLife'> | null,
  nodes: readonly SectorDefinition[] = getMapNodes()
): ExchangeNationWpEngineResult {
  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  if (!nationCfg.switches.wpExchange) {
    return { ok: false, reason: 'switch_off' };
  }

  const requested =
    typeof wp === 'number' && Number.isFinite(wp) ? Math.floor(wp) : 0;
  if (requested <= 0) {
    return { ok: false, reason: 'bad_amount' };
  }

  const status = getWpExchangeStatus(pilot, adminCfg, nodes);
  if (status.nationWp <= 0) {
    return { ok: false, reason: 'no_wp', remaining: status.remaining };
  }
  if (status.remaining <= 0) {
    return { ok: false, reason: 'cap_reached', remaining: 0 };
  }

  const amount = Math.min(requested, status.nationWp, status.remaining);
  const crGained = amount * status.rate;
  const nextNationWp = status.nationWp - amount;
  const nextNationFund =
    Math.max(0, Math.round(pilot.nationFund ?? 0)) + crGained;
  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const nextUsedWp = status.used + amount;
  const nextRemaining = Math.max(0, status.cap - nextUsedWp);
  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const entries: NationLedgerEntry[] = [];
  if (crGained > 0) {
    entries.push({ day, kind: 'wp_exchange', amount: crGained });
  }
  entries.push({
    day,
    kind: 'wp_exchange',
    amount: -amount,
    currency: 'wp',
  });
  const nextLedger = appendNationLedger(
    pilot.nationLedger,
    entries,
    nationCfg.ledgerSize
  );

  return {
    ok: true,
    wpSpent: amount,
    crGained,
    remaining: nextRemaining,
    pilot: {
      ...pilot,
      nationWp: nextNationWp,
      nationFund: nextNationFund,
      wpExchange: {
        month: currentMonth,
        usedWp: nextUsedWp,
      },
      nationLedger: nextLedger,
    },
  };
}
