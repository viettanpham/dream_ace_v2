/**
 * TASK FX-CV-FREE-ALL PART A: World Area Effects ("Hiện tượng vũ trụ")
 *
 * Neutral space phenomena spawning on an area (center + neighbours within radiusHops)
 * as `WorldOp` with `kind: 'world_fx'` and `faction: 'world'`.
 * Same battle/base/intel effects for both factions; no faction can buy them.
 */

import { getCachedConfig, setCachedConfig } from './configCache';

import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseEffectRow,
  Language,
  PilotAccount,
  WorldFxConfig,
  WorldFxEffects,
  WorldFxRowConfig,
  WorldNewsEntry,
  WorldOp,
} from '../types/game';
import { getBaseSiege, sanitizeBaseSiegeConfig } from './baseSiege';
import { neighbours } from './frontline';
import {
  ZERO_BATTLE_UNIT_EVENT_MODIFIERS,
  type BattleUnitEventModifiers,
} from './events';

export const WORLD_FX_ID_PREFIX = 'wfx_' as const;

export const DEFAULT_WORLD_FX_ROWS: readonly WorldFxRowConfig[] = [
  {
    id: 'bao_ion',
    nameVi: 'Bão ion',
    nameEn: 'Ion Storm',
    iconId: 'EV08',
    enabled: true,
    weight: 10,
    durationDays: 5,
    radiusHops: 1,
    effects: {
      maxShieldPct: -20,
      spRegenPct: -20,
    },
  },
  {
    id: 'mua_thien_thach_vt',
    nameVi: 'Mưa thiên thạch',
    nameEn: 'Meteor Shower',
    iconId: 'EV06',
    enabled: true,
    weight: 10,
    durationDays: 4,
    radiusHops: 1,
    effects: {
      battleStartHpPct: -5,
      baseSiegeHpPerDayPct: -1,
      nmOutputPct: 30,
    },
  },
  {
    id: 'tinh_van',
    nameVi: 'Tinh vân điện từ',
    nameEn: 'Electromagnetic Nebula',
    iconId: 'EV14',
    enabled: true,
    weight: 10,
    durationDays: 6,
    radiusHops: 1,
    effects: {
      critRatePct: -10,
      stealthEvaPct: 10,
      intelLevelDelta: -1,
    },
  },
  {
    id: 'gio_mat_troi',
    nameVi: 'Gió mặt trời',
    nameEn: 'Solar Wind',
    iconId: 'EV04',
    enabled: true,
    weight: 10,
    durationDays: 5,
    radiusHops: 1,
    effects: {
      spRegenPct: 30,
      shieldRegenPct: 20,
    },
  },
  {
    id: 'trong_luc',
    nameVi: 'Dị thường trọng lực',
    nameEn: 'Gravity Anomaly',
    iconId: 'EV05',
    enabled: true,
    weight: 10,
    durationDays: 3,
    radiusHops: 1,
    effects: {
      damagePct: 15,
      evaPct: -10,
    },
  },
  {
    id: 'lang_song',
    nameVi: 'Vùng lặng sóng',
    nameEn: 'Calm Sector',
    iconId: 'EV03',
    enabled: true,
    weight: 10,
    durationDays: 7,
    radiusHops: 1,
    effects: {
      supplyDecayPct: -50,
      pirateChancePct: -50,
    },
  },
];

export const DEFAULT_WORLD_FX_CONFIG: WorldFxConfig = {
  enabled: true,
  chancePctPerDay: 15,
  maxActive: 0,
  rows: DEFAULT_WORLD_FX_ROWS.map((r) => ({ ...r, effects: { ...r.effects } })),
};

export function cloneWorldFxConfig(cfg: WorldFxConfig): WorldFxConfig {
  return {
    enabled: cfg.enabled,
    chancePctPerDay: cfg.chancePctPerDay,
    maxActive: cfg.maxActive,
    rows: cfg.rows.map((r) => ({ ...r, effects: { ...r.effects } })),
  };
}

function safeNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function sanitizeEffects(
  raw: unknown,
  fallback?: WorldFxEffects
): WorldFxEffects {
  const src =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : fallback ?? {};
  const out: WorldFxEffects = {};
  const keys: (keyof WorldFxEffects)[] = [
    'maxShieldPct',
    'spRegenPct',
    'battleStartHpPct',
    'baseSiegeHpPerDayPct',
    'nmOutputPct',
    'critRatePct',
    'stealthEvaPct',
    'intelLevelDelta',
    'shieldRegenPct',
    'damagePct',
    'evaPct',
    'supplyDecayPct',
    'pirateChancePct',
  ];
  for (const k of keys) {
    const val = (src as Record<string, unknown>)[k];
    if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
      out[k] = val;
    }
  }
  return out;
}

const worldFxConfigCache = new WeakMap<object, WorldFxConfig>();

export function sanitizeWorldFxConfig(
  raw?: Partial<WorldFxConfig> | null
): WorldFxConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneWorldFxConfig(DEFAULT_WORLD_FX_CONFIG);
  }
  const cached = getCachedConfig(worldFxConfigCache, raw);
  if (cached) return cached;
  const enabled =
    typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_WORLD_FX_CONFIG.enabled;
  const chancePctPerDay = Math.max(
    0,
    safeNum(raw.chancePctPerDay, DEFAULT_WORLD_FX_CONFIG.chancePctPerDay)
  );
  const maxActive = Math.max(
    0,
    Math.floor(safeNum(raw.maxActive, DEFAULT_WORLD_FX_CONFIG.maxActive))
  );

  const defaultById = new Map(DEFAULT_WORLD_FX_ROWS.map((r) => [r.id, r]));
  const rawRows = Array.isArray(raw.rows) ? raw.rows : [];
  const seen = new Set<string>();
  const rows: WorldFxRowConfig[] = [];

  for (const item of rawRows) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const def = defaultById.get(id);
    rows.push({
      id,
      nameVi:
        typeof item.nameVi === 'string' && item.nameVi.trim()
          ? item.nameVi.trim()
          : def?.nameVi ?? id,
      nameEn:
        typeof item.nameEn === 'string' && item.nameEn.trim()
          ? item.nameEn.trim()
          : def?.nameEn ?? def?.nameVi ?? id,
      iconId:
        typeof item.iconId === 'string' && item.iconId.trim()
          ? item.iconId.trim()
          : def?.iconId ?? 'EV08',
      enabled: typeof item.enabled === 'boolean' ? item.enabled : def?.enabled ?? true,
      weight: Math.max(0, safeNum(item.weight, def?.weight ?? 10)),
      durationDays: Math.max(1, Math.floor(safeNum(item.durationDays, def?.durationDays ?? 5))),
      radiusHops: Math.max(0, Math.floor(safeNum(item.radiusHops, def?.radiusHops ?? 1))),
      effects: sanitizeEffects(item.effects, def?.effects),
    });
  }

  // Ensure any default rows missing from older saves are appended
  for (const def of DEFAULT_WORLD_FX_ROWS) {
    if (!seen.has(def.id)) {
      rows.push({ ...def, effects: { ...def.effects } });
    }
  }

  return setCachedConfig(worldFxConfigCache, raw, {
    enabled,
    chancePctPerDay,
    maxActive,
    rows,
  });
}

export function computeWorldFxAreaIds(
  centerId: string,
  radiusHops: number
): string[] {
  const maxHops = Math.max(0, Math.floor(radiusHops));
  const visited = new Set<string>([centerId]);
  let frontier: string[] = [centerId];
  for (let step = 0; step < maxHops; step += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const n of neighbours(id)) {
        if (!visited.has(n)) {
          visited.add(n);
          next.push(n);
        }
      }
    }
    frontier = next;
    if (frontier.length === 0) break;
  }
  return Array.from(visited);
}

function getSectorFactionSimple(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string
): 'allied' | 'hostile' | 'neutral' {
  const bs = pilot.baseStates?.[sectorId];
  if (bs?.faction === 'allied' || bs?.faction === 'hostile') return bs.faction;
  const node = getMapNodeById(sectorId);
  if (node?.initialFaction === 'allied' || node?.initialFaction === 'hostile') {
    return node.initialFaction;
  }
  return 'neutral';
}

export function isSectorFrontlineForWorldFx(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string
): boolean {
  const own = getSectorFactionSimple(pilot, sectorId);
  if (own === 'neutral') return false;
  const opp = own === 'allied' ? 'hostile' : 'allied';
  return neighbours(sectorId).some(
    (nid) => getSectorFactionSimple(pilot, nid) === opp
  );
}

export function sanitizePilotWorldFxOps(raw: unknown): WorldOp[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: WorldOp[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<WorldOp>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
    const targetId =
      typeof obj.targetId === 'string' && obj.targetId.trim()
        ? obj.targetId.trim()
        : '';
    if (!id || !targetId) continue;
    const areaIds = Array.isArray(obj.areaIds)
      ? Array.from(
          new Set(
            obj.areaIds
              .map((x) => (typeof x === 'string' ? x.trim() : ''))
              .filter(Boolean)
          )
        )
      : [targetId];
    if (areaIds.length === 0) areaIds.push(targetId);
    const params: Record<string, number> = {};
    if (obj.params && typeof obj.params === 'object') {
      for (const [k, v] of Object.entries(obj.params)) {
        if (typeof v === 'number' && Number.isFinite(v)) params[k] = v;
      }
    }
    const startDay = Math.max(0, Math.floor(Number(obj.startDay) || 0));
    const activeFromDay = Math.max(
      0,
      Math.floor(Number(obj.activeFromDay) || startDay)
    );
    const endDay = Math.max(
      activeFromDay,
      Math.floor(Number(obj.endDay) || activeFromDay + 5)
    );
    out.push({
      id,
      faction: 'world',
      kind: 'world_fx',
      ...(typeof obj.fxId === 'string' && obj.fxId.trim()
        ? { fxId: obj.fxId.trim() }
        : {}),
      targetId,
      areaIds,
      startDay,
      activeFromDay,
      endDay,
      status: obj.status === 'ended' ? 'ended' : 'active',
      ...(Object.keys(params).length > 0 ? { params } : {}),
    });
  }
  return out;
}

export function getActiveWorldFxOps(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller'>
): WorldOp[] {
  const direct = Array.isArray(pilot.worldFxOps) ? pilot.worldFxOps : [];
  const legacy = pilot.storyteller
    ? Array.isArray(pilot.storyteller.worldFxOps)
      ? pilot.storyteller.worldFxOps
      : (pilot.storyteller.ops ?? []).filter((o) => o.kind === 'world_fx')
    : [];
  const seen = new Set<string>();
  const out: WorldOp[] = [];
  for (const op of [...direct, ...legacy]) {
    if (!op || op.kind !== 'world_fx' || op.status !== 'active') continue;
    if (seen.has(op.id)) continue;
    seen.add(op.id);
    out.push(op);
  }
  return out;
}

function extractEffectsFromOp(
  op: WorldOp,
  cfg?: WorldFxConfig
): WorldFxEffects {
  if (op.params && Object.keys(op.params).length > 0) {
    return sanitizeEffects(op.params);
  }
  const fxId = op.fxId ?? '';
  const row = (cfg?.rows ?? DEFAULT_WORLD_FX_ROWS).find((r) => r.id === fxId);
  return row ? { ...row.effects } : {};
}

export function spawnWorldFxOp(
  pilot: PilotAccount,
  row: WorldFxRowConfig,
  centerId: string,
  day: number,
  worldFxCfg?: Partial<WorldFxConfig> | null
): { pilot: PilotAccount; op: WorldOp; news: WorldNewsEntry } {
  const cfg = sanitizeWorldFxConfig(worldFxCfg);
  const safeDay = Math.max(0, Math.floor(day));
  const areaIds = computeWorldFxAreaIds(centerId, row.radiusHops);
  const existingFx = getActiveWorldFxOps(pilot);
  const seq = existingFx.length + (pilot.storyteller?.history?.length ?? 0) + 1;
  const id = `${WORLD_FX_ID_PREFIX}${row.id}_${safeDay}_${seq}`;

  const params: Record<string, number> = {};
  for (const [k, v] of Object.entries(row.effects)) {
    if (typeof v === 'number' && Number.isFinite(v) && v !== 0) {
      params[k] = v;
    }
  }

  const op: WorldOp = {
    id,
    faction: 'world',
    kind: 'world_fx',
    fxId: row.id,
    targetId: centerId,
    areaIds,
    startDay: safeDay,
    activeFromDay: safeDay,
    endDay: safeDay + Math.max(1, Math.floor(row.durationDays)),
    status: 'active',
    params,
  };

  const prevWorldFx = getActiveWorldFxOps(pilot);
  const nextWorldFx = [...prevWorldFx, op];

  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'world_fx',
    sectorId: centerId,
    params: {
      fxId: row.id,
      phase: 'start',
      durationDays: row.durationDays,
      areaCount: areaIds.length,
    },
  };

  const nextPilot: PilotAccount = {
    ...pilot,
    worldFxOps: nextWorldFx,
    worldNews: [...(pilot.worldNews ?? []), news].slice(-250),
  };

  // Ensure cfg referenced so unused warning never triggers
  void cfg;
  return { pilot: nextPilot, op, news };
}

export interface TickWorldFxResult {
  pilot: PilotAccount;
  spawned: WorldOp[];
  ended: WorldOp[];
  news: WorldNewsEntry[];
}

export function tickWorldFxForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): TickWorldFxResult {
  const cfg = sanitizeWorldFxConfig(adminConfig?.worldFx);
  const safeDay = Math.max(0, Math.floor(day));
  const prevSt = pilot.storyteller;
  const activeFx = getActiveWorldFxOps(pilot);

  const kept: WorldOp[] = [];
  const ended: WorldOp[] = [];
  const news: WorldNewsEntry[] = [];

  for (const op of activeFx) {
    if (safeDay >= op.endDay) {
      const doneOp: WorldOp = { ...op, status: 'ended' };
      ended.push(doneOp);
      news.push({
        day: safeDay,
        kind: 'world_fx',
        sectorId: op.targetId,
        params: {
          fxId: op.fxId ?? '',
          phase: 'end',
        },
      });
    } else {
      kept.push(op);
    }
  }

  let curPilot = pilot;

  // Apply daily base siege HP loss for active world_fx (e.g. mua_thien_thach_vt: -1%/day)
  let nextBaseStates: PilotAccount['baseStates'] | null = null;
  const siegeCfg = sanitizeBaseSiegeConfig(adminConfig?.baseSiege);
  for (const op of kept) {
    const effs = extractEffectsFromOp(op, cfg);
    const siegePctPerDay = effs.baseSiegeHpPerDayPct ?? 0;
    if (siegePctPerDay >= 0) continue;
    const lossFrac = Math.abs(siegePctPerDay) / 100;
    for (const secId of op.areaIds) {
      const bs = (nextBaseStates ?? curPilot.baseStates)?.[secId];
      if (!bs) continue;
      const node = getMapNodeById(secId);
      const siege = getBaseSiege(
        bs,
        node?.baseType ?? 'outpost',
        siegeCfg,
        adminConfig?.baseLife,
        adminConfig?.baseTypes,
        node?.baseTypeVariant
      );
      if (siege.maxHp <= 0 || siege.hp <= 0) continue;
      const dmg = Math.max(1, Math.round(siege.maxHp * lossFrac));
      const nextHp = Math.max(1, siege.hp - dmg);
      if (nextHp !== siege.hp) {
        if (!nextBaseStates) nextBaseStates = { ...curPilot.baseStates };
        nextBaseStates[secId] = {
          ...bs,
          siegeHp: nextHp,
          siegeShield: siege.shield,
        };
      }
    }
  }

  if (ended.length > 0 || nextBaseStates) {
    curPilot = {
      ...curPilot,
      ...(nextBaseStates ? { baseStates: nextBaseStates } : {}),
      worldFxOps: kept,
      ...(news.length > 0
        ? { worldNews: [...(curPilot.worldNews ?? []), ...news].slice(-250) }
        : {}),
    };
  }
  void prevSt;
  void siegeCfg;

  const spawned: WorldOp[] = [];
  if (!cfg.enabled) {
    return { pilot: curPilot, spawned, ended, news };
  }

  const underCap = cfg.maxActive === 0 || kept.length < cfg.maxActive;
  const enabledRows = cfg.rows.filter((r) => r.enabled && r.weight > 0);
  if (
    underCap &&
    enabledRows.length > 0 &&
    cfg.chancePctPerDay > 0 &&
    rng() * 100 < cfg.chancePctPerDay
  ) {
    // Pick row by weight
    const totalWeight = enabledRows.reduce((s, r) => s + r.weight, 0);
    let roll = rng() * totalWeight;
    let pickedRow = enabledRows[enabledRows.length - 1];
    for (const r of enabledRows) {
      roll -= r.weight;
      if (roll <= 0) {
        pickedRow = r;
        break;
      }
    }

    // Pick center base (frontline 2x weight)
    const nodes = getMapNodes();
    if (nodes.length > 0) {
      const weightedCenters = nodes.map((n) => ({
        id: n.id,
        weight: isSectorFrontlineForWorldFx(curPilot, n.id) ? 2 : 1,
      }));
      const totalC = weightedCenters.reduce((s, c) => s + c.weight, 0);
      let cRoll = rng() * totalC;
      let centerId = weightedCenters[weightedCenters.length - 1].id;
      for (const c of weightedCenters) {
        cRoll -= c.weight;
        if (cRoll <= 0) {
          centerId = c.id;
          break;
        }
      }

      const res = spawnWorldFxOp(curPilot, pickedRow, centerId, safeDay, cfg);
      curPilot = res.pilot;
      spawned.push(res.op);
      news.push(res.news);
    }
  }

  return { pilot: curPilot, spawned, ended, news };
}

/**
 * Battle modifiers from active `world_fx` covering `sectorId`.
 * Identical for BOTH allied and enemy sides.
 */
export function getWorldFxBattleModsForSector(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller'>,
  sectorId: string,
  worldFxCfg?: Partial<WorldFxConfig> | null
): { mods: BattleUnitEventModifiers; ops: WorldOp[] } {
  const cfg = sanitizeWorldFxConfig(worldFxCfg);
  const mods: BattleUnitEventModifiers = { ...ZERO_BATTLE_UNIT_EVENT_MODIFIERS };
  const ops: WorldOp[] = [];

  for (const op of getActiveWorldFxOps(pilot)) {
    if (!op.areaIds.includes(sectorId)) continue;
    const effs = extractEffectsFromOp(op, cfg);
    if (effs.maxShieldPct) mods.shieldPct += effs.maxShieldPct;
    if (effs.spRegenPct) mods.spRegenPct += effs.spRegenPct;
    if (effs.battleStartHpPct) {
      mods.startHpPct = (mods.startHpPct ?? 0) + effs.battleStartHpPct;
    }
    if (effs.critRatePct) mods.critRatePct += effs.critRatePct;
    if (effs.stealthEvaPct) {
      mods.stealthEvaPct = (mods.stealthEvaPct ?? 0) + effs.stealthEvaPct;
    }
    if (effs.shieldRegenPct) {
      mods.shieldRegenPct = (mods.shieldRegenPct ?? 0) + effs.shieldRegenPct;
    }
    if (effs.damagePct) mods.damagePct += effs.damagePct;
    if (effs.evaPct) mods.evaPct = (mods.evaPct ?? 0) + effs.evaPct;
    ops.push(op);
  }

  return { mods, ops };
}

/**
 * Base-effect rows emitted into `'world_op'` baseEffects provider for active `world_fx`.
 */
export function getWorldFxBaseEffectRows(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller'>,
  sectorId: string,
  worldFxCfg?: Partial<WorldFxConfig> | null
): BaseEffectRow[] {
  const cfg = sanitizeWorldFxConfig(worldFxCfg);
  const rows: BaseEffectRow[] = [];
  for (const op of getActiveWorldFxOps(pilot)) {
    if (!op.areaIds.includes(sectorId)) continue;
    const effs = extractEffectsFromOp(op, cfg);
    const src = `world_op:${op.id}`;
    if (effs.nmOutputPct) {
      rows.push({ key: 'nmOutputPct', value: effs.nmOutputPct, src });
    }
    if (effs.supplyDecayPct) {
      rows.push({ key: 'supplyDecayPct', value: effs.supplyDecayPct, src });
    }
    if (effs.pirateChancePct) {
      const mult = Math.max(0.05, 1 + effs.pirateChancePct / 100);
      rows.push({ key: 'pirateMult', value: mult, src });
    }
  }
  return rows;
}

/**
 * Intel level delta on `sectorId` from active `world_fx` (e.g. `tinh_van` = -1).
 */
export function getWorldFxIntelDelta(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller'>,
  sectorId: string,
  worldFxCfg?: Partial<WorldFxConfig> | null
): number {
  const cfg = sanitizeWorldFxConfig(worldFxCfg);
  let delta = 0;
  for (const op of getActiveWorldFxOps(pilot)) {
    if (!op.areaIds.includes(sectorId)) continue;
    const effs = extractEffectsFromOp(op, cfg);
    if (effs.intelLevelDelta) delta += effs.intelLevelDelta;
  }
  return delta;
}

export function formatWorldFxEffectLines(
  effects: WorldFxEffects,
  lang: Language = 'vi'
): string[] {
  const fmtSigned = (n: number, suffix = '%'): string =>
    `${n > 0 ? '+' : ''}${n}${suffix}`;
  const lines: string[] = [];
  if (effects.maxShieldPct) {
    lines.push(
      lang === 'en'
        ? `max shield ${fmtSigned(effects.maxShieldPct)}`
        : `khiên tối đa ${fmtSigned(effects.maxShieldPct)}`
    );
  }
  if (effects.spRegenPct) {
    lines.push(
      lang === 'en'
        ? `SP regen ${fmtSigned(effects.spRegenPct)}`
        : `hồi SP ${fmtSigned(effects.spRegenPct)}`
    );
  }
  if (effects.shieldRegenPct) {
    lines.push(
      lang === 'en'
        ? `shield regen ${fmtSigned(effects.shieldRegenPct)}`
        : `hồi khiên ${fmtSigned(effects.shieldRegenPct)}`
    );
  }
  if (effects.battleStartHpPct) {
    lines.push(
      lang === 'en'
        ? `HP at battle start ${fmtSigned(effects.battleStartHpPct)}`
        : `HP đầu trận ${fmtSigned(effects.battleStartHpPct)}`
    );
  }
  if (effects.baseSiegeHpPerDayPct) {
    lines.push(
      lang === 'en'
        ? `base siege HP ${fmtSigned(effects.baseSiegeHpPerDayPct)}/day`
        : `HP công thành ${fmtSigned(effects.baseSiegeHpPerDayPct)}/ngày`
    );
  }
  if (effects.nmOutputPct) {
    lines.push(
      lang === 'en'
        ? `NM mining ${fmtSigned(effects.nmOutputPct)}`
        : `khai thác NM ${fmtSigned(effects.nmOutputPct)}`
    );
  }
  if (effects.critRatePct) {
    lines.push(
      lang === 'en'
        ? `crit ${fmtSigned(effects.critRatePct)}`
        : `chí mạng ${fmtSigned(effects.critRatePct)}`
    );
  }
  if (effects.stealthEvaPct) {
    lines.push(
      lang === 'en'
        ? `stealth EVA ${fmtSigned(effects.stealthEvaPct)}`
        : `né tàng hình ${fmtSigned(effects.stealthEvaPct)}`
    );
  }
  if (effects.intelLevelDelta) {
    lines.push(
      lang === 'en'
        ? `base intel ${fmtSigned(effects.intelLevelDelta, ' lv')}`
        : `tình báo căn cứ ${fmtSigned(effects.intelLevelDelta, ' cấp')}`
    );
  }
  if (effects.damagePct) {
    lines.push(
      lang === 'en'
        ? `damage ${fmtSigned(effects.damagePct)}`
        : `sát thương ${fmtSigned(effects.damagePct)}`
    );
  }
  if (effects.evaPct) {
    lines.push(
      lang === 'en'
        ? `EVA ${fmtSigned(effects.evaPct)}`
        : `né tránh ${fmtSigned(effects.evaPct)}`
    );
  }
  if (effects.supplyDecayPct) {
    lines.push(
      lang === 'en'
        ? `supply decay ${fmtSigned(effects.supplyDecayPct)}`
        : `hao tiếp tế ${fmtSigned(effects.supplyDecayPct)}`
    );
  }
  if (effects.pirateChancePct) {
    lines.push(
      lang === 'en'
        ? `pirate chance ${fmtSigned(effects.pirateChancePct)}`
        : `tỉ lệ cướp biển ${fmtSigned(effects.pirateChancePct)}`
    );
  }
  return lines;
}

export interface AreaEffectView {
  id: string;
  fxId: string;
  name: string;
  icon: string;
  lines: string[];
  daysLeft: number;
  summaryLine: string;
  centerId: string;
  areaIds: string[];
}

export function getAreaEffectsAt(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller' | 'worldClock'>,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi'
): AreaEffectView[] {
  const cfg = sanitizeWorldFxConfig(adminConfig?.worldFx);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const out: AreaEffectView[] = [];
  for (const op of getActiveWorldFxOps(pilot)) {
    if (!op.areaIds.includes(sectorId)) continue;
    const fxId = op.fxId ?? '';
    const row = cfg.rows.find((r) => r.id === fxId);
    const name = row
      ? lang === 'en'
        ? row.nameEn || row.nameVi
        : row.nameVi
      : fxId || op.id;
    const icon = row?.iconId ?? 'EV08';
    const effs = extractEffectsFromOp(op, cfg);
    const lines = formatWorldFxEffectLines(effs, lang);
    const daysLeft = Math.max(0, Math.ceil(op.endDay - worldDay));
    const daysPart =
      lang === 'en' ? `${daysLeft}d left` : `còn ${daysLeft} ngày`;
    const summaryLine =
      lines.length > 0
        ? `${name}: ${lines.join(' · ')} · ${daysPart}`
        : `${name} · ${daysPart}`;
    out.push({
      id: op.id,
      fxId,
      name,
      icon,
      lines,
      daysLeft,
      summaryLine,
      centerId: op.targetId,
      areaIds: op.areaIds,
    });
  }
  return out;
}

export function getAllActiveWorldFxViews(
  pilot: Pick<PilotAccount, 'worldFxOps' | 'storyteller' | 'worldClock'>,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi'
): AreaEffectView[] {
  const cfg = sanitizeWorldFxConfig(adminConfig?.worldFx);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  return getActiveWorldFxOps(pilot).map((op) => {
    const fxId = op.fxId ?? '';
    const row = cfg.rows.find((r) => r.id === fxId);
    const name = row
      ? lang === 'en'
        ? row.nameEn || row.nameVi
        : row.nameVi
      : fxId || op.id;
    const icon = row?.iconId ?? 'EV08';
    const effs = extractEffectsFromOp(op, cfg);
    const lines = formatWorldFxEffectLines(effs, lang);
    const daysLeft = Math.max(0, Math.ceil(op.endDay - worldDay));
    const daysPart =
      lang === 'en' ? `${daysLeft}d left` : `còn ${daysLeft} ngày`;
    const summaryLine =
      lines.length > 0
        ? `${name}: ${lines.join(' · ')} · ${daysPart}`
        : `${name} · ${daysPart}`;
    return {
      id: op.id,
      fxId,
      name,
      icon,
      lines,
      daysLeft,
      summaryLine,
      centerId: op.targetId,
      areaIds: op.areaIds,
    };
  });
}
