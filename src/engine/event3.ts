import {
  cloneDefaultEvents,
  EVENT3_BE_BOI_TAI_CHINH_ID,
  EVENT3_DICH_BENH_ID,
  EVENT3_DINH_CONG_ID,
  EVENT3_MUNG_CHIEN_THANG_ID,
  EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
  EVENT3_QUOC_TANG_ID,
  EVENT3_THANG_SAN_XUAT_ID,
  EVENT3_UNG_HO_TIEN_TUYEN_ID,
} from '../data/events';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseEffectRow,
  BaseFaction,
  EventFactionScope,
  EventInstance,
  EventLayer,
  GameEvent,
  Language,
  NationInboxChoice,
  NationInboxItem,
  NationInboxResolvedBy,
  NationPolicyEffect,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import {
  BaseEffectAdminConfigInput,
  formatEffectDisplayLabel,
  formatEffectDisplayValue,
  getEffectKeyMeta,
  getEffectPolarity,
  isEffectActive,
  refreshBaseEffects,
  registerBaseEffectProvider,
} from './baseEffects';
import { initEnemyFactionState } from './enemyFaction';
import {
  formatEventDescription,
  formatEventEndDate,
  getCalendarEventWindowForYear,
  getEventFaction,
  getEventLayer,
  getEventTrigger,
  getWorldMonthsPhase,
  isCalendarEventActiveOnDay,
  pickAiEventScale,
  resolveEventScale,
  sanitizeEventScales,
  sanitizeEventSystemConfig,
  scaleEventEffects,
} from './events';
import { sanitizeWorldTimeConfig } from './migration';
import { sanitizeNationConfig } from './nationConfig';
import {
  appendNationLedger,
  createInboxItem,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
  registerInboxKindHandler,
} from './nationInbox';
import { registerGearSaleMultHook } from './baseProduction';

export const DEFAULT_ALLIED_NATION_NAME_VI = 'Liên minh VSS';
export const DEFAULT_ALLIED_NATION_NAME_EN = 'VSS Alliance';
export const DEFAULT_HOSTILE_NATION_NAME_VI = 'Đế quốc Địch';
export const DEFAULT_HOSTILE_NATION_NAME_EN = 'Enemy Empire';

export function getNationDisplayName(
  faction: 'allied' | 'hostile',
  lang: Language = 'vi',
  pilot?: Pick<PilotAccount, 'enemyFaction'> | null
): string {
  if (faction === 'allied') {
    return lang === 'en'
      ? DEFAULT_ALLIED_NATION_NAME_EN
      : DEFAULT_ALLIED_NATION_NAME_VI;
  }
  const customEnemy =
    pilot?.enemyFaction &&
    typeof (pilot.enemyFaction as { name?: string }).name === 'string' &&
    (pilot.enemyFaction as { name?: string }).name!.trim()
      ? (pilot.enemyFaction as { name?: string }).name!.trim()
      : '';
  if (customEnemy) return customEnemy;
  return lang === 'en'
    ? DEFAULT_HOSTILE_NATION_NAME_EN
    : DEFAULT_HOSTILE_NATION_NAME_VI;
}

export function getEventsCatalog(
  adminConfig?: Partial<Pick<AdminConfig, 'events'>> | null
): GameEvent[] {
  if (Array.isArray(adminConfig?.events) && adminConfig.events.length > 0) {
    return adminConfig.events;
  }
  return cloneDefaultEvents();
}

export function getSectorHopsMap(
  centerId: string,
  maxHops: number
): string[] {
  const safeMax = Math.max(0, Math.floor(maxHops));
  const map = getActiveMap();
  const adj = new Map<string, string[]>();
  for (const lane of map.lanes) {
    if (!adj.has(lane.from)) adj.set(lane.from, []);
    if (!adj.has(lane.to)) adj.set(lane.to, []);
    adj.get(lane.from)!.push(lane.to);
    adj.get(lane.to)!.push(lane.from);
  }
  const visited = new Set<string>([centerId]);
  const queue: Array<{ id: string; dist: number }> = [{ id: centerId, dist: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist >= safeMax) continue;
    for (const nb of adj.get(cur.id) ?? []) {
      if (visited.has(nb)) continue;
      visited.add(nb);
      queue.push({ id: nb, dist: cur.dist + 1 });
    }
  }
  return Array.from(visited);
}

export function isFrontlineSectorForFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile'
): boolean {
  const opposing: BaseFaction = faction === 'allied' ? 'hostile' : 'allied';
  const map = getActiveMap();
  for (const lane of map.lanes) {
    const other =
      lane.from === sectorId
        ? lane.to
        : lane.to === sectorId
          ? lane.from
          : null;
    if (!other) continue;
    const otherSt = pilot.baseStates?.[other];
    const otherFaction =
      otherSt?.faction ?? getMapNodeById(other)?.initialFaction;
    if (otherFaction === opposing) return true;
  }
  return false;
}

/**
 * Returns effects for an active EventInstance, handling choice-driven card consequences
 * and scale multipliers (duration and stationedExtendDays never scale).
 */
export function resolveInstanceEffects(
  inst: EventInstance,
  row: GameEvent | undefined,
  adminConfig?: Partial<Pick<AdminConfig, 'eventScales'>> | null
): NationPolicyEffect[] {
  if (inst.rowId === EVENT3_DICH_BENH_ID) {
    if (inst.choice === 'quarantine') {
      return [{ key: 'attractionPct', value: -50 }];
    }
    if (inst.choice === 'ignore') {
      return [{ key: 'deathPct', value: 30 }];
    }
    return [];
  }
  if (inst.rowId === EVENT3_DINH_CONG_ID) {
    if (inst.choice === 'raise_welfare') {
      return [{ key: 'welfareLevel', value: 200 }];
    }
    if (inst.choice === 'refuse') {
      return [
        { key: 'buildingOutput', value: -30 },
        { key: 'loyaltyPlus', value: -5 },
      ];
    }
    return [];
  }
  if (!row || !Array.isArray(row.baseEffects) || row.baseEffects.length === 0) {
    return [];
  }
  const scale = inst.scale
    ? resolveEventScale(inst.scale, adminConfig?.eventScales)
    : undefined;
  return scaleEventEffects(row.baseEffects, scale);
}

function getCalendarOrWorldMonthBaseEffectRows(
  ev: GameEvent,
  worldDay: number,
  dpm: number,
  sectorId: string,
  baseFaction: BaseFaction,
  adminConfig?: Partial<Pick<AdminConfig, 'eventSystem'>> | null
): BaseEffectRow[] {
  if (!ev.enabled) return [];
  if (!Array.isArray(ev.baseEffects) || ev.baseEffects.length === 0) return [];
  const evFaction = getEventFaction(ev);
  if (evFaction !== 'both') {
    if (baseFaction === 'neutral' || evFaction !== baseFaction) return [];
  }
  if (ev.scope !== 'global' && 'base' in ev.scope && ev.scope.base !== sectorId) {
    return [];
  }

  let active = false;
  if (ev.calendar) {
    active = isCalendarEventActiveOnDay(ev, worldDay, dpm, adminConfig?.eventSystem);
  } else if (
    getEventTrigger(ev) === 'calendar' &&
    ev.duration.kind === 'worldMonths'
  ) {
    active = getWorldMonthsPhase(ev.duration, worldDay, dpm, ev.anchorWorldDay).active;
  }
  if (!active) return [];

  return ev.baseEffects
    .filter((eff) => eff && typeof eff.key === 'string' && Number.isFinite(eff.value))
    .map((eff) => ({
      key: eff.key.trim(),
      value: eff.value,
      src: `event:${ev.id}`,
    }));
}

/**
 * Base-effect provider `'event'`: feeds world/nation/base event baseEffects into `life.effectRows`.
 */
export function eventBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
): BaseEffectRow[] {
  const adminCfg = adminConfig as Partial<AdminConfig> | null | undefined;
  const sysCfg = sanitizeEventSystemConfig(adminCfg?.eventSystem);
  if (!sysCfg.enabled) return [];
  const bs = pilot.baseStates?.[sectorId];
  const baseFaction: BaseFaction =
    bs?.faction ?? getMapNodeById(sectorId)?.initialFaction ?? 'neutral';
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const dpm = sanitizeWorldTimeConfig(adminCfg?.worldTime).daysPerMonth || 30;
  const catalog = getEventsCatalog(adminCfg);
  const byId = new Map<string, GameEvent>(catalog.map((e) => [e.id, e]));
  const out: BaseEffectRow[] = [];

  // 1) Calendar & worldMonths events
  for (const ev of catalog) {
    const rows = getCalendarOrWorldMonthBaseEffectRows(
      ev,
      worldDay,
      dpm,
      sectorId,
      baseFaction,
      adminCfg
    );
    if (rows.length > 0) out.push(...rows);
  }

  // 2) Active eventInstances (world random, nation auto/random/council, base random/card/paid)
  const instances = pilot.eventInstances ?? [];
  for (const inst of instances) {
    if (worldDay < inst.startDay || worldDay >= inst.endDay) continue;
    const row = byId.get(inst.rowId);
    if (row && !row.enabled) continue;

    if (inst.layer === 'world') {
      if (
        inst.affectedSectorIds &&
        inst.affectedSectorIds.length > 0 &&
        !inst.affectedSectorIds.includes(sectorId)
      ) {
        continue;
      }
    } else if (inst.layer === 'nation') {
      if (
        inst.faction !== 'both' &&
        (baseFaction === 'neutral' || inst.faction !== baseFaction)
      ) {
        continue;
      }
    } else if (inst.layer === 'base') {
      if (inst.sectorId !== sectorId) continue;
    }

    const effects = resolveInstanceEffects(inst, row, adminCfg);
    const isFrontOnly = row?.frontOnly === true || inst.rowId === EVENT3_UNG_HO_TIEN_TUYEN_ID;
    const isFront =
      isFrontOnly && (baseFaction === 'allied' || baseFaction === 'hostile')
        ? isFrontlineSectorForFaction(pilot, sectorId, baseFaction)
        : true;

    for (const eff of effects) {
      // ung_ho_tien_tuyen: donationPct applies to all bases; loyaltyPlus applies only at front bases.
      if (isFrontOnly && eff.key === 'loyaltyPlus' && !isFront) {
        continue;
      }
      out.push({
        key: eff.key,
        value: eff.value,
        src: `event:${inst.rowId}`,
      });
    }
  }

  return out;
}

// Register canonical `'event'` provider on module load
registerBaseEffectProvider('event', eventBaseEffectProvider);

/**
 * Sums a specific effect key from active 3-layer events at a base (or nation-wide when sectorId omitted).
 */
export function getBaseEventEffectSum(
  pilot: Pick<PilotAccount, 'baseStates' | 'worldClock' | 'eventInstances'> | null | undefined,
  sectorId: string,
  key: string,
  adminConfig?: Partial<AdminConfig> | null
): number {
  if (!pilot) return 0;
  // Prefer cached life.effectRows if present for this key? Recompute directly from eventBaseEffectProvider
  // so callers work even before refreshBaseEffects is invoked.
  const rows = eventBaseEffectProvider(
    pilot as PilotAccount,
    sectorId,
    adminConfig
  );
  let sum = 0;
  for (const r of rows) {
    if (r.key === key && Number.isFinite(r.value)) {
      sum += r.value;
    }
  }
  return sum;
}

export function getNationEventEffectSum(
  pilot: Pick<PilotAccount, 'baseStates' | 'worldClock' | 'eventInstances'> | null | undefined,
  faction: 'allied' | 'hostile',
  key: string,
  adminConfig?: Partial<AdminConfig> | null
): number {
  if (!pilot) return 0;
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return 0;
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map<string, GameEvent>(catalog.map((e) => [e.id, e]));
  let sum = 0;

  for (const ev of catalog) {
    if (!ev.enabled || !Array.isArray(ev.baseEffects)) continue;
    const layer = getEventLayer(ev);
    if (layer === 'base') continue;
    const evFaction = getEventFaction(ev);
    if (evFaction !== 'both' && evFaction !== faction) continue;
    let active = false;
    if (ev.calendar) {
      active = isCalendarEventActiveOnDay(ev, worldDay, dpm, adminConfig?.eventSystem);
    } else if (getEventTrigger(ev) === 'calendar' && ev.duration.kind === 'worldMonths') {
      active = getWorldMonthsPhase(ev.duration, worldDay, dpm, ev.anchorWorldDay).active;
    }
    if (!active) continue;
    for (const eff of ev.baseEffects) {
      if (eff.key === key && Number.isFinite(eff.value)) sum += eff.value;
    }
  }

  for (const inst of pilot.eventInstances ?? []) {
    if (inst.layer === 'base') continue;
    if (worldDay < inst.startDay || worldDay >= inst.endDay) continue;
    if (inst.faction !== 'both' && inst.faction !== faction) continue;
    const row = byId.get(inst.rowId);
    if (row && !row.enabled) continue;
    for (const eff of resolveInstanceEffects(inst, row, adminConfig)) {
      if (eff.key === key && Number.isFinite(eff.value)) sum += eff.value;
    }
  }
  return sum;
}

/**
 * Computes exact security presence bonus points (`securityPerDay * activeDays`) for a base
 * over the month window `[monthStartDay, monthEndDay)`.
 */
export function getEventSecurityPresenceForMonth(
  pilot: Pick<PilotAccount, 'baseStates' | 'worldClock' | 'eventInstances'> | null | undefined,
  sectorId: string,
  faction: BaseFaction,
  monthStartDay: number,
  monthEndDay: number,
  adminConfig?: Partial<AdminConfig> | null
): number {
  if (!pilot || faction === 'neutral') return 0;
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return 0;
  const start = Math.max(0, Math.floor(monthStartDay));
  const end = Math.max(start, Math.floor(monthEndDay));
  if (end <= start) return 0;

  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map<string, GameEvent>(catalog.map((e) => [e.id, e]));
  let totalPoints = 0;

  // 1) Calendar events overlapping [start, end)
  const startYear = Math.floor(start / (12 * dpm));
  const endYear = Math.floor(Math.max(start, end - 1) / (12 * dpm));
  for (const ev of catalog) {
    if (!ev.enabled || !ev.calendar || !Array.isArray(ev.baseEffects)) continue;
    const evFaction = getEventFaction(ev);
    if (evFaction !== 'both' && evFaction !== faction) continue;
    let perDay = 0;
    for (const eff of ev.baseEffects) {
      if (eff.key === 'securityPerDay' && Number.isFinite(eff.value)) {
        perDay += eff.value;
      }
    }
    if (perDay === 0) continue;
    for (let y = startYear; y <= endYear; y++) {
      const win = getCalendarEventWindowForYear(ev, y, dpm, adminConfig?.eventSystem);
      if (!win) continue;
      const overlap = Math.max(0, Math.min(end, win.endDay) - Math.max(start, win.startDay));
      if (overlap > 0) {
        totalPoints += perDay * overlap;
      }
    }
  }

  // 2) Active / overlapping EventInstances
  for (const inst of pilot.eventInstances ?? []) {
    const overlap = Math.max(0, Math.min(end, inst.endDay) - Math.max(start, inst.startDay));
    if (overlap <= 0) continue;
    if (inst.layer === 'base' && inst.sectorId !== sectorId) continue;
    if (inst.layer === 'nation' && inst.faction !== 'both' && inst.faction !== faction) continue;
    if (
      inst.layer === 'world' &&
      inst.affectedSectorIds &&
      inst.affectedSectorIds.length > 0 &&
      !inst.affectedSectorIds.includes(sectorId)
    ) {
      continue;
    }
    const row = byId.get(inst.rowId);
    if (row && !row.enabled) continue;
    for (const eff of resolveInstanceEffects(inst, row, adminConfig)) {
      if (eff.key === 'securityPerDay' && Number.isFinite(eff.value)) {
        totalPoints += eff.value * overlap;
      }
    }
  }

  return Math.round(totalPoints);
}

/**
 * Registers a gearSale hook reading `life.effectRows` if attached to `ProductionNodeInput`
 * (and `baseProduction.ts` also reads `gearSale` from `life.effectRows`).
 */
registerGearSaleMultHook((sector) => {
  const withRows = sector as { effectRows?: readonly BaseEffectRow[] };
  if (!Array.isArray(withRows.effectRows) || withRows.effectRows.length === 0) {
    return 1;
  }
  let pct = 0;
  for (const r of withRows.effectRows) {
    if (r.key === 'gearSale' && Number.isFinite(r.value)) {
      pct += r.value;
    }
  }
  return pct !== 0 ? Math.max(0, 1 + pct / 100) : 1;
});

export interface UpsertEventInstanceInput {
  rowId: string;
  layer: EventLayer;
  faction: EventFactionScope;
  sectorId?: string;
  affectedSectorIds?: string[];
  startDay: number;
  durationDays: number;
  scale?: string;
  choice?: string;
  targetBuildingId?: string;
  extendedFleetIds?: string[];
  meta?: Record<string, number | string | boolean>;
}

/**
 * Starts or extends an event instance.
 * Rule A1: Same row at the same place extends `endDay`, never duplicates!
 */
export function upsertEventInstance(
  pilot: PilotAccount,
  input: UpsertEventInstanceInput
): { pilot: PilotAccount; instance: EventInstance; extended: boolean } {
  const safeStart = Math.max(0, Math.floor(input.startDay));
  const safeDur = Math.max(1, Math.floor(input.durationDays));
  const prevList = Array.isArray(pilot.eventInstances) ? pilot.eventInstances : [];

  const matchIdx = prevList.findIndex(
    (inst) =>
      inst.rowId === input.rowId &&
      inst.layer === input.layer &&
      inst.faction === input.faction &&
      (inst.sectorId ?? '') === (input.sectorId ?? '') &&
      inst.endDay > safeStart
  );

  if (matchIdx >= 0) {
    const existing = prevList[matchIdx];
    const updated: EventInstance = {
      ...existing,
      endDay: Math.max(existing.endDay, safeStart) + safeDur,
      ...(input.scale !== undefined ? { scale: input.scale } : {}),
      ...(input.choice !== undefined ? { choice: input.choice } : {}),
      ...(input.affectedSectorIds !== undefined
        ? { affectedSectorIds: input.affectedSectorIds }
        : {}),
      ...(input.targetBuildingId !== undefined
        ? { targetBuildingId: input.targetBuildingId }
        : {}),
      ...(input.extendedFleetIds !== undefined
        ? { extendedFleetIds: input.extendedFleetIds }
        : {}),
      ...(input.meta !== undefined
        ? { meta: { ...(existing.meta ?? {}), ...input.meta } }
        : {}),
    };
    const nextList = prevList.map((it, i) => (i === matchIdx ? updated : it));
    return {
      pilot: { ...pilot, eventInstances: nextList },
      instance: updated,
      extended: true,
    };
  }

  let seq = 1;
  const existingIds = new Set(prevList.map((i) => i.id));
  const baseKey = `ev_${input.rowId}_${input.faction}_${input.sectorId ?? 'all'}_${safeStart}`;
  let id = baseKey;
  while (existingIds.has(id)) {
    seq += 1;
    id = `${baseKey}_${seq}`;
  }

  const created: EventInstance = {
    id,
    rowId: input.rowId,
    layer: input.layer,
    faction: input.faction,
    ...(input.sectorId !== undefined ? { sectorId: input.sectorId } : {}),
    ...(input.affectedSectorIds && input.affectedSectorIds.length > 0
      ? { affectedSectorIds: input.affectedSectorIds }
      : {}),
    startDay: safeStart,
    endDay: safeStart + safeDur,
    ...(input.scale !== undefined ? { scale: input.scale } : {}),
    ...(input.choice !== undefined ? { choice: input.choice } : {}),
    ...(input.targetBuildingId !== undefined
      ? { targetBuildingId: input.targetBuildingId }
      : {}),
    ...(input.extendedFleetIds && input.extendedFleetIds.length > 0
      ? { extendedFleetIds: input.extendedFleetIds }
      : {}),
    ...(input.meta !== undefined ? { meta: input.meta } : {}),
  };

  return {
    pilot: { ...pilot, eventInstances: [...prevList, created] },
    instance: created,
    extended: false,
  };
}

export function buildEventStartNewsEntry(params: {
  day: number;
  row: Pick<GameEvent, 'id' | 'nameVi' | 'nameEn'>;
  faction: EventFactionScope;
  endDay: number;
  sectorId?: string;
  pilot?: Pick<PilotAccount, 'enemyFaction'> | null;
  adminConfig?: Partial<Pick<AdminConfig, 'worldTime'>> | null;
}): WorldNewsEntry {
  const nationVi =
    params.faction === 'both'
      ? 'Thế giới'
      : getNationDisplayName(params.faction, 'vi', params.pilot);
  const nationEn =
    params.faction === 'both'
      ? 'World'
      : getNationDisplayName(params.faction, 'en', params.pilot);
  const endDateVi = formatEventEndDate(
    params.endDay,
    params.adminConfig?.worldTime,
    'vi'
  );
  const endDateEn = formatEventEndDate(
    params.endDay,
    params.adminConfig?.worldTime,
    'en'
  );
  return {
    day: Math.max(0, Math.floor(params.day)),
    kind: 'event3',
    sectorId: params.sectorId ?? 'sector_01',
    params: {
      rowId: params.row.id,
      faction: params.faction,
      nationVi,
      nationEn,
      nameVi: params.row.nameVi,
      nameEn: params.row.nameEn,
      endDay: params.endDay,
      endDateVi,
      endDateEn,
      textVi: `[${nationVi}] ${params.row.nameVi} bắt đầu · đến ${endDateVi}`,
      textEn: `[${nationEn}] ${params.row.nameEn} started · until ${endDateEn}`,
    },
  };
}

function appendWorldNewsEntries(
  pilot: PilotAccount,
  entries: readonly WorldNewsEntry[],
  newsCap = 80
): PilotAccount {
  if (entries.length === 0) return pilot;
  const merged = [...(pilot.worldNews ?? []), ...entries];
  const trimmed =
    newsCap > 0 && merged.length > newsCap
      ? merged.slice(merged.length - newsCap)
      : merged;
  return { ...pilot, worldNews: trimmed };
}

/**
 * A5 capture/loss hook:
 * - Capturing faction gets `mung_chien_thang` (extends if active)
 * - Losing faction gets `quoc_tang` (extends if active)
 * - Losing >= frontlineLossThreshold (2) bases in a month triggers `ung_ho_tien_tuyen`
 */
export function onBaseCapturedOrLostForEvents(
  pilot: PilotAccount,
  sectorId: string,
  newOwner: BaseFaction,
  prevOwner: BaseFaction,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled || newOwner === prevOwner) {
    return { pilot, news: [] };
  }
  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const monthIdx = Math.floor(safeDay / dpm);
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map(catalog.map((e) => [e.id, e]));

  let cur = pilot;
  const news: WorldNewsEntry[] = [];

  // 1) Capturer -> mung_chien_thang
  if (newOwner === 'allied' || newOwner === 'hostile') {
    const winRow = byId.get(EVENT3_MUNG_CHIEN_THANG_ID);
    if (winRow && winRow.enabled) {
      const durDays =
        winRow.durationDays ?? Math.max(1, Math.round((winRow.durationMonths ?? 1) * dpm));
      const res = upsertEventInstance(cur, {
        rowId: winRow.id,
        layer: 'nation',
        faction: newOwner,
        startDay: safeDay,
        durationDays: durDays,
        meta: { triggerSectorId: sectorId },
      });
      cur = res.pilot;
      news.push(
        buildEventStartNewsEntry({
          day: safeDay,
          row: winRow,
          faction: newOwner,
          endDay: res.instance.endDay,
          sectorId,
          pilot: cur,
          adminConfig,
        })
      );
    }
  }

  // 2) Loser -> quoc_tang + monthly loss tracker -> ung_ho_tien_tuyen
  if (prevOwner === 'allied' || prevOwner === 'hostile') {
    const mournRow = byId.get(EVENT3_QUOC_TANG_ID);
    if (mournRow && mournRow.enabled) {
      const durDays =
        mournRow.durationDays ?? Math.max(1, Math.round((mournRow.durationMonths ?? 1) * dpm));
      const res = upsertEventInstance(cur, {
        rowId: mournRow.id,
        layer: 'nation',
        faction: prevOwner,
        startDay: safeDay,
        durationDays: durDays,
        meta: { triggerSectorId: sectorId },
      });
      cur = res.pilot;
      news.push(
        buildEventStartNewsEntry({
          day: safeDay,
          row: mournRow,
          faction: prevOwner,
          endDay: res.instance.endDay,
          sectorId,
          pilot: cur,
          adminConfig,
        })
      );
    }

    const prevLosses =
      cur.eventMonthlyLosses && cur.eventMonthlyLosses.month === monthIdx
        ? cur.eventMonthlyLosses
        : { month: monthIdx, allied: 0, hostile: 0 };
    const nextLosses = {
      ...prevLosses,
      [prevOwner]: prevLosses[prevOwner] + 1,
    };
    cur = { ...cur, eventMonthlyLosses: nextLosses };

    if (nextLosses[prevOwner] >= sysCfg.frontlineLossThreshold) {
      const frontRow = byId.get(EVENT3_UNG_HO_TIEN_TUYEN_ID);
      if (frontRow && frontRow.enabled) {
        const durDays =
          frontRow.durationDays ??
          Math.max(1, Math.round((frontRow.durationMonths ?? 1) * dpm));
        const res = upsertEventInstance(cur, {
          rowId: frontRow.id,
          layer: 'nation',
          faction: prevOwner,
          startDay: safeDay,
          durationDays: durDays,
          meta: { triggerSectorId: sectorId },
        });
        cur = res.pilot;
        news.push(
          buildEventStartNewsEntry({
            day: safeDay,
            row: frontRow,
            faction: prevOwner,
            endDay: res.instance.endDay,
            sectorId,
            pilot: cur,
            adminConfig,
          })
        );
      }
    }
  }

  cur = appendWorldNewsEntries(cur, news, adminConfig?.baseLife?.newsSize ?? 80);
  cur = refreshBaseEffects(cur, adminConfig);
  return { pilot: cur, news };
}

export type NationEventStartReason =
  | 'disabled'
  | 'not_found'
  | 'not_council_event'
  | 'cooldown'
  | 'not_enough_cr';

export interface StartNationEventResult {
  ok: boolean;
  reason?: NationEventStartReason;
  cooldownLeftDays?: number;
  feeCr?: number;
  instance?: EventInstance;
  pilot: PilotAccount;
}

export function getNationEventCooldownLeftDays(
  pilot: Pick<PilotAccount, 'eventCooldowns'>,
  rowId: string,
  faction: 'allied' | 'hostile',
  worldDay: number,
  cooldownMonths: number,
  daysPerMonth: number
): number {
  const key = `nation:${faction}:${rowId}`;
  const lastDay = pilot.eventCooldowns?.[key];
  if (lastDay === undefined) return 0;
  const cdDays = Math.max(0, Math.round(cooldownMonths * daysPerMonth));
  const readyDay = lastDay + cdDays;
  return Math.max(0, readyDay - Math.floor(worldDay));
}

/**
 * A5: Starts a council-opened nation event (`ngay_hoi_tuyen_quan`, `thang_san_xuat`, or custom council row)
 * for either faction (`allied` pays from `pilot.nationFund`; `hostile` pays from `pilot.enemyFaction.fund`).
 */
export function startNationEvent(
  pilot: PilotAccount,
  rowId: string,
  scaleId: string = 'normal',
  faction: 'allied' | 'hostile' = 'allied',
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null
): StartNationEventResult {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) {
    return { ok: false, reason: 'disabled', pilot };
  }
  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const catalog = getEventsCatalog(adminConfig);
  const row = catalog.find((e) => e.id === rowId);
  if (!row || !row.enabled) {
    return { ok: false, reason: 'not_found', pilot };
  }
  if (getEventLayer(row) !== 'nation' || getEventTrigger(row) !== 'council') {
    return { ok: false, reason: 'not_council_event', pilot };
  }

  const cooldownMonths = row.cooldownMonths ?? 12;
  const cooldownLeftDays = getNationEventCooldownLeftDays(
    pilot,
    row.id,
    faction,
    safeDay,
    cooldownMonths,
    dpm
  );
  if (cooldownLeftDays > 0) {
    return { ok: false, reason: 'cooldown', cooldownLeftDays, pilot };
  }

  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const scale = resolveEventScale(scaleId, scales);
  const baseFee = row.feeCr ?? 500000;
  const feeCr = Math.max(0, Math.round(baseFee * scale.feeMult));

  let cur = pilot;
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  if (faction === 'allied') {
    const fund = Math.max(0, Math.round(cur.nationFund ?? 0));
    if (fund < feeCr) {
      return { ok: false, reason: 'not_enough_cr', feeCr, pilot };
    }
    cur = {
      ...cur,
      nationFund: fund - feeCr,
      nationLedger: appendNationLedger(
        cur.nationLedger,
        [
          {
            day: safeDay,
            kind: 'nation_event',
            amount: -feeCr,
            personName: `${row.nameVi} (${scale.nameVi})`,
          },
        ],
        nationCfg.ledgerSize
      ),
    };
  } else {
    const ef = cur.enemyFaction ?? initEnemyFactionState({ seed: cur.name, nationCfg: adminConfig?.nation });
    const fund = Math.max(0, Math.round(ef.fund ?? 0));
    if (fund < feeCr) {
      return { ok: false, reason: 'not_enough_cr', feeCr, pilot };
    }
    cur = {
      ...cur,
      enemyFaction: {
        ...ef,
        fund: fund - feeCr,
      },
    };
  }

  // Duration does NOT scale with eventScales
  const durationDays =
    row.durationDays ?? Math.max(1, Math.round((row.durationMonths ?? 2) * dpm));
  const upserted = upsertEventInstance(cur, {
    rowId: row.id,
    layer: 'nation',
    faction,
    startDay: safeDay,
    durationDays,
    scale: scale.id,
    meta: { feeCr },
  });
  cur = {
    ...upserted.pilot,
    eventCooldowns: {
      ...(upserted.pilot.eventCooldowns ?? {}),
      [`nation:${faction}:${row.id}`]: safeDay,
    },
  };

  const news = buildEventStartNewsEntry({
    day: safeDay,
    row,
    faction,
    endDay: upserted.instance.endDay,
    pilot: cur,
    adminConfig,
  });
  cur = appendWorldNewsEntries(cur, [news], adminConfig?.baseLife?.newsSize ?? 80);
  cur = refreshBaseEffects(cur, adminConfig);

  return {
    ok: true,
    feeCr,
    instance: upserted.instance,
    pilot: cur,
  };
}

/**
 * A5: Council pays 5% (configurable) of nation fund to end active `be_boi_tai_chinh` early.
 */
export function payToEndFinancialScandal(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile' = 'allied',
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null
): { ok: boolean; costCr: number; pilot: PilotAccount } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  const safeDay = Math.max(0, Math.floor(worldDay));
  const instances = pilot.eventInstances ?? [];
  const idx = instances.findIndex(
    (inst) =>
      inst.rowId === EVENT3_BE_BOI_TAI_CHINH_ID &&
      inst.layer === 'nation' &&
      inst.faction === faction &&
      inst.startDay <= safeDay &&
      inst.endDay > safeDay
  );
  if (idx < 0) return { ok: false, costCr: 0, pilot };

  const pct = Math.max(0, sysCfg.councilScandalEndFundPct);
  let cur = pilot;
  let costCr = 0;
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);

  if (faction === 'allied') {
    const fund = Math.max(0, Math.round(cur.nationFund ?? 0));
    costCr = Math.round((fund * pct) / 100);
    cur = {
      ...cur,
      nationFund: Math.max(0, fund - costCr),
      ...(costCr > 0
        ? {
            nationLedger: appendNationLedger(
              cur.nationLedger,
              [
                {
                  day: safeDay,
                  kind: 'nation_event',
                  amount: -costCr,
                  personName: 'Dập bê bối tài chính',
                },
              ],
              nationCfg.ledgerSize
            ),
          }
        : {}),
    };
  } else {
    const ef = cur.enemyFaction ?? initEnemyFactionState({ seed: cur.name, nationCfg: adminConfig?.nation });
    const fund = Math.max(0, Math.round(ef.fund ?? 0));
    costCr = Math.round((fund * pct) / 100);
    cur = {
      ...cur,
      enemyFaction: {
        ...ef,
        fund: Math.max(0, fund - costCr),
      },
    };
  }

  const nextInstances = instances.map((inst, i) =>
    i === idx ? { ...inst, endDay: safeDay, choice: 'paid_end' } : inst
  );
  cur = refreshBaseEffects({ ...cur, eventInstances: nextInstances }, adminConfig);
  return { ok: true, costCr, pilot: cur };
}

/**
 * Monthly & yearly scheduler for World random events, Nation yearly events,
 * and Council nation-event proposals (allied inbox / enemy AI).
 */
export function tickMonthlyWorldAndNationEvents(
  pilot: PilotAccount,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return { pilot, news: [] };

  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const monthIdx = Math.floor(safeDay / dpm);
  const yearIdx = Math.floor(monthIdx / 12);
  const catalog = getEventsCatalog(adminConfig);
  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);

  let cur = pilot;
  const news: WorldNewsEntry[] = [];

  // 1) Monthly random world events (once per month)
  if (cur.eventLastRollMonth !== monthIdx) {
    const allNodes = getMapNodes();
    for (const ev of catalog) {
      if (!ev.enabled) continue;
      if (getEventLayer(ev) !== 'world' || getEventTrigger(ev) !== 'random') {
        continue;
      }
      const chance = ev.chancePerMonth ?? 0;
      if (chance <= 0) continue;
      if (rng() * 100 < chance) {
        const durDays =
          ev.durationDays ?? Math.max(1, Math.round((ev.durationMonths ?? 1) * dpm));
        let sectorId: string | undefined;
        let affectedSectorIds: string[] | undefined;
        if (ev.radiusHops !== undefined && allNodes.length > 0) {
          const picked = allNodes[Math.floor(rng() * allNodes.length) % allNodes.length];
          sectorId = picked.id;
          affectedSectorIds = getSectorHopsMap(picked.id, ev.radiusHops);
        }
        const res = upsertEventInstance(cur, {
          rowId: ev.id,
          layer: 'world',
          faction: 'both',
          ...(sectorId ? { sectorId } : {}),
          ...(affectedSectorIds ? { affectedSectorIds } : {}),
          startDay: safeDay,
          durationDays: durDays,
        });
        cur = res.pilot;
        news.push(
          buildEventStartNewsEntry({
            day: safeDay,
            row: ev,
            faction: 'both',
            endDay: res.instance.endDay,
            sectorId,
            pilot: cur,
            adminConfig,
          })
        );
      }
    }

    // Calendar world/nation start news for events starting in this month
    const monthOfYear = (monthIdx % 12) + 1;
    for (const ev of catalog) {
      if (!ev.enabled || !ev.calendar) continue;
      const win = getCalendarEventWindowForYear(ev, yearIdx, dpm, adminConfig?.eventSystem);
      if (!win) continue;
      if (win.startDay >= monthIdx * dpm && win.startDay < (monthIdx + 1) * dpm) {
        const evFaction = getEventFaction(ev);
        if (evFaction === 'both' && getEventLayer(ev) === 'nation') {
          for (const f of ['allied', 'hostile'] as const) {
            news.push(
              buildEventStartNewsEntry({
                day: win.startDay,
                row: ev,
                faction: f,
                endDay: win.endDay,
                pilot: cur,
                adminConfig,
              })
            );
          }
        } else {
          news.push(
            buildEventStartNewsEntry({
              day: win.startDay,
              row: ev,
              faction: evFaction,
              endDay: win.endDay,
              pilot: cur,
              adminConfig,
            })
          );
        }
      }
    }

    // Also worldMonths calendar events starting on this month boundary
    for (const ev of catalog) {
      if (
        !ev.enabled ||
        ev.calendar ||
        getEventTrigger(ev) !== 'calendar' ||
        ev.duration.kind !== 'worldMonths'
      ) {
        continue;
      }
      const phaseNow = getWorldMonthsPhase(ev.duration, safeDay, dpm, ev.anchorWorldDay);
      const phasePrev =
        safeDay > 0
          ? getWorldMonthsPhase(ev.duration, safeDay - 1, dpm, ev.anchorWorldDay)
          : { active: false };
      if (phaseNow.active && !phasePrev.active && phaseNow.daysLeft !== null) {
        const endDay = safeDay + Math.max(1, Math.round(phaseNow.daysLeft));
        news.push(
          buildEventStartNewsEntry({
            day: safeDay,
            row: ev,
            faction: getEventFaction(ev),
            endDay,
            pilot: cur,
            adminConfig,
          })
        );
      }
    }

    cur = { ...cur, eventLastRollMonth: monthIdx };
  }

  // 2) Yearly random nation events (once per year, each faction independently)
  if (cur.eventLastRollYear !== yearIdx) {
    for (const ev of catalog) {
      if (!ev.enabled) continue;
      if (getEventLayer(ev) !== 'nation' || getEventTrigger(ev) !== 'random') {
        continue;
      }
      const chance = ev.chancePerYear ?? 0;
      if (chance <= 0) continue;
      const durDays =
        ev.durationDays ?? Math.max(1, Math.round((ev.durationMonths ?? 2) * dpm));

      for (const faction of ['allied', 'hostile'] as const) {
        if (rng() * 100 >= chance) continue;
        const res = upsertEventInstance(cur, {
          rowId: ev.id,
          layer: 'nation',
          faction,
          startDay: safeDay,
          durationDays: durDays,
        });
        cur = res.pilot;
        news.push(
          buildEventStartNewsEntry({
            day: safeDay,
            row: ev,
            faction,
            endDay: res.instance.endDay,
            pilot: cur,
            adminConfig,
          })
        );

        // Financial scandal: allied council gets inbox option to pay 5% to end; enemy decides directly
        if (ev.id === EVENT3_BE_BOI_TAI_CHINH_ID) {
          if (faction === 'allied') {
            const fund = Math.max(0, Math.round(cur.nationFund ?? 0));
            const costCr = Math.round((fund * sysCfg.councilScandalEndFundPct) / 100);
            const hasOpen = (cur.nationInbox?.items ?? []).some(
              (it) =>
                it.kind === 'nation_event' &&
                it.status === 'open' &&
                it.payload?.subtype === 'end_scandal'
            );
            if (!hasOpen) {
              const created = createInboxItem(
                cur,
                {
                  kind: 'nation_event',
                  action: 'council_policy',
                  amount: costCr,
                  createdDay: safeDay,
                  deadlineDay: safeDay + (nationCfg.inbox.deadlineDaysByKind.nation_event ?? 7),
                  councilPick: 'approve',
                  payload: {
                    subtype: 'end_scandal',
                    rowId: ev.id,
                    pct: sysCfg.councilScandalEndFundPct,
                    costCr,
                  },
                },
                adminConfig?.nation
              );
              cur = created.pilot;
            }
          } else {
            // Enemy leader decides without inbox: pays 5% if fund > 0
            const ef = cur.enemyFaction ?? initEnemyFactionState({ seed: cur.name, nationCfg: adminConfig?.nation });
            if ((ef.fund ?? 0) > 0) {
              const ended = payToEndFinancialScandal(cur, 'hostile', safeDay, adminConfig);
              cur = ended.pilot;
            }
          }
        }
      }
    }
    cur = { ...cur, eventLastRollYear: yearIdx };
  }

  // 3) Council nation event proposals every councilIntervalMonths (default 3)
  const interval = Math.max(1, sysCfg.councilIntervalMonths);
  const lastCouncil = cur.eventLastCouncilMonth ?? -interval;
  if (monthIdx > 0 && monthIdx - lastCouncil >= interval) {
    const councilRows = catalog.filter(
      (e) =>
        e.enabled &&
        getEventLayer(e) === 'nation' &&
        getEventTrigger(e) === 'council'
    );

    if (councilRows.length > 0) {
      // Allied: propose via inbox (if no open proposal already)
      const hasOpenProposal = (cur.nationInbox?.items ?? []).some(
        (it) =>
          it.kind === 'nation_event' &&
          it.status === 'open' &&
          it.payload?.subtype === 'propose_nation_event'
      );
      if (!hasOpenProposal) {
        const alliedFund = Math.max(0, Math.round(cur.nationFund ?? 0));
        const eligibleAllied = councilRows.filter((r) => {
          const cd = getNationEventCooldownLeftDays(
            cur,
            r.id,
            'allied',
            safeDay,
            r.cooldownMonths ?? 12,
            dpm
          );
          return cd === 0 && alliedFund >= (r.feeCr ?? 500000);
        });
        if (eligibleAllied.length > 0) {
          const picked =
            eligibleAllied[Math.floor(rng() * eligibleAllied.length) % eligibleAllied.length];
          const baseFee = picked.feeCr ?? 500000;
          const aiScale = pickAiEventScale(
            baseFee,
            alliedFund,
            scales,
            sysCfg.aiMaxScaleFundPct
          );
          const feeCr = Math.round(baseFee * aiScale.feeMult);
          const created = createInboxItem(
            cur,
            {
              kind: 'nation_event',
              action: 'council_policy',
              amount: feeCr,
              createdDay: safeDay,
              deadlineDay: safeDay + (nationCfg.inbox.deadlineDaysByKind.nation_event ?? 7),
              councilPick: 'approve',
              payload: {
                subtype: 'propose_nation_event',
                rowId: picked.id,
                scaleId: aiScale.id,
                feeCr,
              },
            },
            adminConfig?.nation
          );
          cur = created.pilot;
        }
      }

      // Hostile: enemy leader decides without inbox
      const ef = cur.enemyFaction ?? initEnemyFactionState({ seed: cur.name, nationCfg: adminConfig?.nation });
      const enemyFund = Math.max(0, Math.round(ef.fund ?? 0));
      const eligibleHostile = councilRows.filter((r) => {
        const cd = getNationEventCooldownLeftDays(
          cur,
          r.id,
          'hostile',
          safeDay,
          r.cooldownMonths ?? 12,
          dpm
        );
        return cd === 0 && enemyFund >= (r.feeCr ?? 500000);
      });
      if (eligibleHostile.length > 0) {
        const picked =
          eligibleHostile[Math.floor(rng() * eligibleHostile.length) % eligibleHostile.length];
        const baseFee = picked.feeCr ?? 500000;
        const aiScale = pickAiEventScale(
          baseFee,
          enemyFund,
          scales,
          sysCfg.aiMaxScaleFundPct
        );
        const started = startNationEvent(
          cur,
          picked.id,
          aiScale.id,
          'hostile',
          safeDay,
          adminConfig
        );
        if (started.ok) {
          cur = started.pilot;
        }
      }
    }

    cur = { ...cur, eventLastCouncilMonth: monthIdx };
  }

  cur = appendWorldNewsEntries(cur, news, adminConfig?.baseLife?.newsSize ?? 80);
  cur = refreshBaseEffects(cur, adminConfig);
  return { pilot: cur, news };
}

/** Takes `cost` from the commander's wallet and gives the nation its money and ledger back. */
function chargeCommander(
  before: PilotAccount,
  after: PilotAccount,
  cost: number
): InboxKindApplyResult {
  const wallet = Math.round(before.credits ?? 0);
  if (wallet < cost) return { ok: false, reason: 'no_money', pilot: before };
  return {
    ok: true,
    status: 'approved',
    paidAmount: cost,
    pilot: {
      ...after,
      credits: wallet - cost,
      nationFund: before.nationFund,
      nationLedger: before.nationLedger,
    },
  };
}

// Register nation_event inbox handler
function applyNationEventInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, day, nationCfg, baseLifeCfg } = ctx;
  if (choice === 'reject') {
    return { ok: true, pilot, status: 'rejected' };
  }
  const mergedAdmin: Partial<AdminConfig> = {
    nation: nationCfg,
    baseLife: baseLifeCfg,
  };
  const subtype = String(item.payload?.subtype ?? '');
  if (subtype === 'end_scandal') {
    const res = payToEndFinancialScandal(pilot, 'allied', day, mergedAdmin);
    if (res.ok && choice === 'commander_wallet') {
      return chargeCommander(pilot, res.pilot, res.costCr);
    }
    return { ok: res.ok, pilot: res.pilot, status: res.ok ? 'approved' : 'expired' };
  }
  if (subtype === 'propose_nation_event') {
    const rowId = String(item.payload?.rowId ?? '');
    const scaleId = String(item.payload?.scaleId ?? 'normal');
    const byCommander = choice === 'commander_wallet';
    const res = startNationEvent(
      byCommander ? { ...pilot, nationFund: Number.MAX_SAFE_INTEGER } : pilot,
      rowId,
      scaleId,
      'allied',
      day,
      mergedAdmin
    );
    if (res.ok && byCommander) return chargeCommander(pilot, res.pilot, res.feeCr ?? 0);
    return { ok: res.ok, pilot: res.pilot, status: res.ok ? 'approved' : 'expired' };
  }
  return { ok: true, pilot, status: 'rejected' };
}

registerInboxKindHandler('nation_event', applyNationEventInboxHandler);

// ---- C1: Pure view helper getActiveEventEffects (UI does no math) ----

export interface ActiveEventEffectLineView {
  key: string;
  label: string;
  value: number;
  valueText: string;
  polarity: 'good' | 'bad' | 'neutral';
  pending: boolean;
  displayText: string;
}

export interface ActiveEventItemView {
  id: string;
  rowId: string;
  layer: EventLayer;
  faction: EventFactionScope;
  name: string;
  scaleId?: string;
  scaleName?: string;
  sectorId?: string;
  placeName?: string;
  nationName?: string;
  startDay: number;
  endDay: number | null;
  endDateText: string;
  description: string;
  effects: ActiveEventEffectLineView[];
  status: 'active' | 'upcoming' | 'past';
  isEnemy: boolean;
}

export interface ActiveEventTotalPartView {
  eventId: string;
  name: string;
  value: number;
  valueText: string;
}

export interface ActiveEventTotalView {
  key: string;
  label: string;
  total: number;
  totalText: string;
  polarity: 'good' | 'bad' | 'neutral';
  pending: boolean;
  parts: ActiveEventTotalPartView[];
  summaryText: string;
}

export interface ActiveEventEffectsView {
  events: ActiveEventItemView[];
  totals: ActiveEventTotalView[];
}

export interface GetActiveEventEffectsQuery {
  layer?: EventLayer;
  faction?: 'allied' | 'hostile';
  sectorId?: string;
  lang?: Language;
  worldDay?: number;
  includeEnemy?: boolean;
  /** Minimum intel level required to see enemy base events (default 2). */
  enemyBaseIntelLevel?: (sectorId: string) => number;
}

function formatEffectLineView(
  key: string,
  value: number,
  lang: Language
): ActiveEventEffectLineView {
  const meta = getEffectKeyMeta(key);
  const pending = meta ? meta.status === 'later' : !isEffectActive(key);
  const label = formatEffectDisplayLabel(key, lang);
  const valueText = formatEffectDisplayValue(key, value, lang);
  const pendingSuffix = pending ? (lang === 'en' ? ' (pending)' : ' (chờ)') : '';
  return {
    key,
    label,
    value,
    valueText,
    polarity: getEffectPolarity(key, value),
    pending,
    displayText: `${label} ${valueText}${pendingSuffix}`,
  };
}

function legacyModifiersToEffectLines(
  ev: GameEvent,
  lang: Language
): ActiveEventEffectLineView[] {
  const mapTarget: Record<string, string | undefined> = {
    exp: 'battleExpPct',
    credits: 'battleCrPct',
    wp: 'battleWpPct',
  };
  const out: ActiveEventEffectLineView[] = [];
  for (const mod of ev.modifiers) {
    const mapped = mapTarget[mod.target];
    if (mapped) {
      out.push(formatEffectLineView(mapped, mod.percent, lang));
    } else {
      const sign = mod.percent > 0 ? '+' : '';
      const unit =
        mod.target === 'enemyGear' || mod.target === 'merchantExtraItems'
          ? ''
          : '%';
      const label =
        mod.target === 'merchantUpgradePct'
          ? lang === 'en'
            ? 'Intel merchant upgrade'
            : 'Nâng cấp tin tình báo'
          : mod.target === 'merchantExtraItems'
            ? lang === 'en'
              ? 'Intel merchant extra items'
              : 'Thêm hàng tình báo'
            : mod.target;
      const valueText = `${sign}${mod.percent}${unit}`;
      out.push({
        key: `mod:${mod.target}`,
        label,
        value: mod.percent,
        valueText,
        polarity: mod.percent >= 0 ? 'good' : 'bad',
        pending: false,
        displayText: `${label} ${valueText}`,
      });
    }
  }
  return out;
}

/**
 * C1: Pure view helper returning active events (with formatted descriptions & per-effect lines)
 * and additive totals with breakdown parts. UI does no math.
 */
export function getActiveEventEffects(
  pilot: PilotAccount | null | undefined,
  adminConfig: Partial<AdminConfig> | null | undefined,
  query: GetActiveEventEffectsQuery = {}
): ActiveEventEffectsView {
  const lang: Language = query.lang ?? 'vi';
  const faction: 'allied' | 'hostile' = query.faction ?? 'allied';
  const worldDay = Math.max(
    0,
    Math.floor(query.worldDay ?? pilot?.worldClock?.worldDay ?? 0)
  );
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const yearIdx = Math.floor(worldDay / (12 * dpm));
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);

  const events: ActiveEventItemView[] = [];
  if (!sysCfg.enabled) {
    return { events: [], totals: [] };
  }

  const getBaseName = (secId?: string): string => {
    if (!secId) return '';
    const node = getMapNodeById(secId);
    if (!node) return secId;
    return node.name || secId;
  };

  // 1) Calendar & worldMonths events
  for (const ev of catalog) {
    if (!ev.enabled) continue;
    const layer = getEventLayer(ev);
    if (query.layer && layer !== query.layer) continue;
    const evFaction = getEventFaction(ev);
    const matchesOwn = evFaction === 'both' || evFaction === faction;
    const matchesEnemy =
      query.includeEnemy === true &&
      evFaction !== 'both' &&
      evFaction !== faction;
    if (!matchesOwn && !matchesEnemy) continue;

    let active = false;
    let startDay = 0;
    let endDay: number | null = null;

    if (ev.calendar) {
      const win = getCalendarEventWindowForYear(ev, yearIdx, dpm, adminConfig?.eventSystem);
      if (win && worldDay >= win.startDay && worldDay < win.endDay) {
        active = true;
        startDay = win.startDay;
        endDay = win.endDay;
      }
    } else if (
      getEventTrigger(ev) === 'calendar' &&
      ev.duration.kind === 'worldMonths'
    ) {
      const ph = getWorldMonthsPhase(ev.duration, worldDay, dpm, ev.anchorWorldDay);
      if (ph.active) {
        active = true;
        startDay = worldDay;
        endDay =
          ph.daysLeft !== null
            ? worldDay + Math.max(1, Math.round(ph.daysLeft))
            : null;
      }
    }
    if (!active) continue;

    const displayFaction: 'allied' | 'hostile' =
      evFaction === 'both' ? faction : evFaction;
    const nationName =
      layer === 'nation'
        ? getNationDisplayName(displayFaction, lang, pilot)
        : undefined;
    const endDateText =
      endDay !== null
        ? formatEventEndDate(endDay, adminConfig?.worldTime, lang)
        : lang === 'en'
          ? 'Ongoing'
          : 'Đang diễn ra';
    const rawDesc =
      lang === 'en' && ev.descriptionEn ? ev.descriptionEn : ev.descriptionVi;
    const description = formatEventDescription(rawDesc, {
      nationName: nationName ?? getNationDisplayName(faction, lang, pilot),
      baseName: getBaseName(query.sectorId),
      endDateText,
    });
    const effects: ActiveEventEffectLineView[] = [
      ...legacyModifiersToEffectLines(ev, lang),
      ...(ev.baseEffects ?? []).map((e) =>
        formatEffectLineView(e.key, e.value, lang)
      ),
    ];

    events.push({
      id: `cal_${ev.id}_${displayFaction}`,
      rowId: ev.id,
      layer,
      faction: evFaction,
      name: lang === 'en' ? ev.nameEn : ev.nameVi,
      nationName,
      startDay,
      endDay,
      endDateText,
      description,
      effects,
      status: 'active',
      isEnemy: evFaction !== 'both' && evFaction !== faction,
    });
  }

  // 2) Active EventInstances
  for (const inst of pilot?.eventInstances ?? []) {
    if (worldDay < inst.startDay || worldDay >= inst.endDay) continue;
    if (query.layer && inst.layer !== query.layer) continue;

    const isEnemy =
      inst.faction !== 'both' && inst.faction !== faction;
    if (isEnemy && !query.includeEnemy) continue;

    if (query.sectorId) {
      if (inst.layer === 'base' && inst.sectorId !== query.sectorId) continue;
      if (
        inst.layer === 'world' &&
        inst.affectedSectorIds &&
        inst.affectedSectorIds.length > 0 &&
        !inst.affectedSectorIds.includes(query.sectorId)
      ) {
        continue;
      }
    }

    // Enemy base events only shown from intel >= 2
    if (isEnemy && inst.layer === 'base' && inst.sectorId) {
      const intelLv = query.enemyBaseIntelLevel
        ? query.enemyBaseIntelLevel(inst.sectorId)
        : 0;
      if (intelLv < 2) continue;
    }

    const row = byId.get(inst.rowId);
    if (row && !row.enabled) continue;
    const sc = inst.scale ? resolveEventScale(inst.scale, scales) : undefined;
    const resolvedEffects = resolveInstanceEffects(inst, row, adminConfig);
    const displayFaction: 'allied' | 'hostile' =
      inst.faction === 'both' ? faction : inst.faction;
    const nationName =
      inst.layer === 'nation' || isEnemy
        ? getNationDisplayName(displayFaction, lang, pilot)
        : undefined;
    const placeSectorId =
      inst.sectorId ??
      (typeof inst.meta?.triggerSectorId === 'string'
        ? inst.meta.triggerSectorId
        : undefined);
    const placeName = placeSectorId ? getBaseName(placeSectorId) : undefined;
    const endDateText = formatEventEndDate(
      inst.endDay,
      adminConfig?.worldTime,
      lang
    );
    const rawDesc = row
      ? lang === 'en' && row.descriptionEn
        ? row.descriptionEn
        : row.descriptionVi
      : '';
    const description = formatEventDescription(rawDesc, {
      nationName: nationName ?? getNationDisplayName(displayFaction, lang, pilot),
      baseName: placeName ?? getBaseName(query.sectorId),
      endDateText,
    });
    const effects = resolvedEffects.map((e) =>
      formatEffectLineView(e.key, e.value, lang)
    );

    events.push({
      id: inst.id,
      rowId: inst.rowId,
      layer: inst.layer,
      faction: inst.faction,
      name: row ? (lang === 'en' ? row.nameEn : row.nameVi) : inst.rowId,
      ...(sc ? { scaleId: sc.id, scaleName: lang === 'en' ? sc.nameEn : sc.nameVi } : {}),
      ...(inst.sectorId ? { sectorId: inst.sectorId } : {}),
      ...(placeName ? { placeName } : {}),
      ...(nationName ? { nationName } : {}),
      startDay: inst.startDay,
      endDay: inst.endDay,
      endDateText,
      description,
      effects,
      status: 'active',
      isEnemy,
    });
  }

  // Build additive totals ONLY across own-faction / both-faction events (not enemy-only events)
  const totalMap = new Map<
    string,
    {
      label: string;
      total: number;
      pending: boolean;
      parts: ActiveEventTotalPartView[];
    }
  >();

  for (const ev of events) {
    if (ev.isEnemy) continue;
    for (const eff of ev.effects) {
      let bucket = totalMap.get(eff.key);
      if (!bucket) {
        bucket = {
          label: eff.label,
          total: eff.key === 'patrolFreqMult' ? 1 : 0,
          pending: eff.pending,
          parts: [],
        };
        totalMap.set(eff.key, bucket);
      }
      if (eff.key === 'patrolFreqMult') {
        bucket.total = Math.round((bucket.total + (eff.value - 1)) * 1000) / 1000;
      } else {
        bucket.total = Math.round((bucket.total + eff.value) * 1000) / 1000;
      }
      bucket.parts.push({
        eventId: ev.id,
        name: ev.name,
        value: eff.value,
        valueText: eff.valueText,
      });
    }
  }

  const totals: ActiveEventTotalView[] = [];
  for (const [key, b] of totalMap.entries()) {
    const totalText = key.startsWith('mod:')
      ? `${b.total > 0 ? '+' : ''}${b.total}${key === 'mod:merchantExtraItems' || key === 'mod:enemyGear' ? '' : '%'}`
      : formatEffectDisplayValue(key, b.total, lang);
    const pendingSuffix = b.pending ? (lang === 'en' ? ' (pending)' : ' (chờ)') : '';
    const partsStr = b.parts.map((p) => `${p.name} ${p.valueText}`).join(' · ');
    totals.push({
      key,
      label: b.label,
      total: b.total,
      totalText,
      polarity: getEffectPolarity(key, b.total),
      pending: b.pending,
      parts: b.parts,
      summaryText: `${b.label} ${totalText}${pendingSuffix} = ${partsStr}`,
    });
  }

  return { events, totals };
}

export interface EventScheduleView {
  running: ActiveEventItemView[];
  upcoming: ActiveEventItemView[];
  past: ActiveEventItemView[];
}

/**
 * Pure schedule helper for Command Events tab: returns running, upcoming (calendar / worldMonths),
 * and past (ended eventInstances) items for a layer, with enemy nation names and intel>=2 gating on enemy bases.
 */
export function getEventCatalogScheduleView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  query: GetActiveEventEffectsQuery = {}
): EventScheduleView {
  const lang: Language = query.lang ?? 'vi';
  const faction: 'allied' | 'hostile' = query.faction ?? 'allied';
  const worldDay = Math.max(
    0,
    Math.floor(query.worldDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const currentYearIdx = Math.floor(worldDay / (12 * dpm));
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);

  if (!sysCfg.enabled) {
    return { running: [], upcoming: [], past: [] };
  }

  const activeView = getActiveEventEffects(pilot, adminConfig, {
    ...query,
    includeEnemy: query.includeEnemy ?? true,
  });
  const running = activeView.events;
  const activeRowKeys = new Set(
    running.map((r) => `${r.rowId}:${r.faction}:${r.sectorId ?? ''}`)
  );

  const upcoming: ActiveEventItemView[] = [];
  for (const ev of catalog) {
    if (!ev.enabled) continue;
    const layer = getEventLayer(ev);
    if (query.layer && layer !== query.layer) continue;
    const evFaction = getEventFaction(ev);
    const isEnemy = evFaction !== 'both' && evFaction !== faction;
    if (isEnemy && query.includeEnemy === false) continue;

    let nextStartDay: number | null = null;
    let nextEndDay: number | null = null;
    if (ev.calendar) {
      for (const yOff of [0, 1]) {
        const win = getCalendarEventWindowForYear(
          ev,
          currentYearIdx + yOff,
          dpm,
          adminConfig?.eventSystem
        );
        if (win && win.startDay > worldDay) {
          nextStartDay = win.startDay;
          nextEndDay = win.endDay;
          break;
        }
      }
    } else if (ev.duration?.kind === 'worldMonths') {
      const phase = getWorldMonthsPhase(ev.duration, worldDay, dpm, ev.anchorWorldDay);
      if (
        !phase.active &&
        phase.daysUntilStart !== null &&
        phase.daysUntilStart > 0
      ) {
        nextStartDay = worldDay + phase.daysUntilStart;
        nextEndDay = nextStartDay + Math.max(1, ev.duration.activeMonths * dpm);
      }
    }

    if (nextStartDay === null || nextEndDay === null) continue;
    if (activeRowKeys.has(`${ev.id}:${evFaction}:`)) continue;

    const nationName =
      layer === 'nation'
        ? getNationDisplayName(
            evFaction === 'hostile' ? 'hostile' : 'allied',
            lang,
            pilot
          )
        : undefined;
    const endDateText = formatEventEndDate(nextEndDay, adminConfig?.worldTime, lang);
    const effects = (ev.baseEffects ?? []).map((eff) => {
      const meta = getEffectKeyMeta(eff.key);
      const label = formatEffectDisplayLabel(eff.key, lang);
      const valueText = formatEffectDisplayValue(eff.key, eff.value, lang);
      const pending = meta?.status === 'later';
      const pendingSuffix = pending ? (lang === 'en' ? ' (pending)' : ' (chờ)') : '';
      return {
        key: eff.key,
        label,
        value: eff.value,
        valueText,
        polarity: getEffectPolarity(eff.key, eff.value),
        pending,
        displayText: `${label} ${valueText}${pendingSuffix}`,
      };
    });

    const rawDesc =
      (lang === 'en' ? ev.descriptionEn || ev.descriptionVi : ev.descriptionVi) ??
      '';
    upcoming.push({
      id: `upcoming:${ev.id}:${nextStartDay}`,
      rowId: ev.id,
      layer,
      faction: evFaction,
      name: lang === 'en' ? ev.nameEn || ev.nameVi : ev.nameVi,
      nationName,
      startDay: nextStartDay,
      endDay: nextEndDay,
      endDateText,
      description: formatEventDescription(rawDesc, {
        nationName: nationName ?? getNationDisplayName(faction, lang, pilot),
        endDateText,
      }),
      effects,
      status: 'upcoming',
      isEnemy,
    });
  }
  upcoming.sort((a, b) => a.startDay - b.startDay);

  const past: ActiveEventItemView[] = [];
  for (const inst of pilot.eventInstances ?? []) {
    if (worldDay < inst.endDay) continue;
    if (query.layer && inst.layer !== query.layer) continue;
    if (query.sectorId && inst.sectorId !== query.sectorId) continue;
    const isEnemy = inst.faction !== 'both' && inst.faction !== faction;
    if (isEnemy && query.includeEnemy === false) continue;
    if (isEnemy && inst.layer === 'base' && inst.sectorId) {
      const intelLv = query.enemyBaseIntelLevel
        ? query.enemyBaseIntelLevel(inst.sectorId)
        : 0;
      if (intelLv < 2) continue;
    }

    const row = byId.get(inst.rowId);
    const scale = inst.scale ? resolveEventScale(inst.scale, scales) : undefined;
    const placeName = inst.sectorId
      ? getMapNodeById(inst.sectorId)?.name ?? inst.sectorId
      : undefined;
    const nationName =
      inst.layer === 'nation'
        ? getNationDisplayName(
            inst.faction === 'hostile' ? 'hostile' : 'allied',
            lang,
            pilot
          )
        : undefined;
    const endDateText = formatEventEndDate(inst.endDay, adminConfig?.worldTime, lang);
    const resolvedEffs = resolveInstanceEffects(inst, row, adminConfig);
    const effects = resolvedEffs.map((eff) => {
      const meta = getEffectKeyMeta(eff.key);
      const label = formatEffectDisplayLabel(eff.key, lang);
      const valueText = formatEffectDisplayValue(eff.key, eff.value, lang);
      const pending = meta?.status === 'later';
      const pendingSuffix = pending ? (lang === 'en' ? ' (pending)' : ' (chờ)') : '';
      return {
        key: eff.key,
        label,
        value: eff.value,
        valueText,
        polarity: getEffectPolarity(eff.key, eff.value),
        pending,
        displayText: `${label} ${valueText}${pendingSuffix}`,
      };
    });

    const pastRawDesc = row
      ? (lang === 'en'
          ? row.descriptionEn || row.descriptionVi
          : row.descriptionVi) ?? ''
      : '';
    past.push({
      id: inst.id,
      rowId: inst.rowId,
      layer: inst.layer,
      faction: inst.faction,
      name: row ? (lang === 'en' ? row.nameEn || row.nameVi : row.nameVi) : inst.rowId,
      scaleId: scale?.id,
      scaleName: scale ? (lang === 'en' ? scale.nameEn : scale.nameVi) : undefined,
      sectorId: inst.sectorId,
      placeName,
      nationName,
      startDay: inst.startDay,
      endDay: inst.endDay,
      endDateText,
      description: row
        ? formatEventDescription(pastRawDesc, {
            nationName: nationName ?? getNationDisplayName(faction, lang, pilot),
            baseName: placeName ?? '',
            endDateText,
          })
        : '',
      effects,
      status: 'past',
      isEnemy,
    });
  }
  past.sort((a, b) => (b.endDay ?? 0) - (a.endDay ?? 0));

  return { running, upcoming, past };
}

export {
  EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
  EVENT3_THANG_SAN_XUAT_ID,
};
