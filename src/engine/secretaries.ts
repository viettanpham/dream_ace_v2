// SEC-ALL: Secretaries (Thư ký) — extra role on existing VSS Commander fleet officers.
// Data-driven levels, postings ('with_fleet' | 'with_commander' | 'at_hq'),
// highest-secretary resolution per fleet / task force, travel hours math,
// personal GEAR stat multiplier, leader priority, and seat/fleet cleanup.

import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  AdminConfig,
  CombatUnit,
  Fleet,
  FleetRank,
  PilotAccount,
  SecretariesConfig,
  SecretaryAssignment,
  SecretaryLevelDef,
  SecretaryLevelId,
  SecretaryPosting,
} from '../types/game';

export const SECRETARY_LEVEL_ORDER: readonly SecretaryLevelId[] = [
  'L3',
  'L2',
  'L1',
] as const;

export const SECRETARY_POSTINGS: readonly SecretaryPosting[] = [
  'with_fleet',
  'with_commander',
  'at_hq',
] as const;

export const DEFAULT_SECRETARIES_CONFIG: SecretariesConfig = {
  switchOn: true,
  levels: [
    {
      id: 'L3',
      nameVi: 'Thư ký Commander',
      nameEn: 'Commander Secretary',
      speedPct: 20,
      minSavedHours: 18,
      statPct: 30,
      buffEffectPct: 20,
      max: 5,
    },
    {
      id: 'L2',
      nameVi: 'Thư ký phụ',
      nameEn: 'Deputy Secretary',
      speedPct: 15,
      minSavedHours: 15,
      statPct: 25,
      buffEffectPct: 15,
      max: 5,
    },
    {
      id: 'L1',
      nameVi: 'Trợ lý',
      nameEn: 'Assistant',
      speedPct: 10,
      minSavedHours: 12,
      statPct: 20,
      buffEffectPct: 10,
      max: 5,
    },
  ],
};

function clampNonNegative(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, n);
}

function clampNonNegativeInt(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

export function cloneSecretariesConfig(
  cfg: SecretariesConfig = DEFAULT_SECRETARIES_CONFIG
): SecretariesConfig {
  return {
    switchOn: Boolean(cfg.switchOn),
    levels: cfg.levels.map((l) => ({ ...l })),
  };
}

const secretariesConfigCache = new WeakMap<object, SecretariesConfig>();

export function sanitizeSecretariesConfig(
  raw?: Partial<SecretariesConfig> | null
): SecretariesConfig {
  const def = DEFAULT_SECRETARIES_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneSecretariesConfig(def);
  }
  const cached = getCachedConfig(secretariesConfigCache, raw);
  if (cached) return cached;
  const rawLevels = Array.isArray(raw.levels) ? raw.levels : [];
  const byId = new Map<SecretaryLevelId, Partial<SecretaryLevelDef>>();
  for (const item of rawLevels) {
    if (
      item &&
      (item.id === 'L3' || item.id === 'L2' || item.id === 'L1') &&
      !byId.has(item.id)
    ) {
      byId.set(item.id, item);
    }
  }
  const levels: SecretaryLevelDef[] = def.levels.map((defRow) => {
    const r = byId.get(defRow.id);
    if (!r) return { ...defRow };
    const nameVi =
      typeof r.nameVi === 'string' && r.nameVi.trim().length > 0
        ? r.nameVi.trim()
        : defRow.nameVi;
    const nameEn =
      typeof r.nameEn === 'string' && r.nameEn.trim().length > 0
        ? r.nameEn.trim()
        : defRow.nameEn;
    return {
      id: defRow.id,
      nameVi,
      nameEn,
      speedPct: clampNonNegative(r.speedPct, defRow.speedPct),
      minSavedHours: clampNonNegative(r.minSavedHours, defRow.minSavedHours),
      statPct: clampNonNegative(r.statPct, defRow.statPct),
      buffEffectPct: clampNonNegative(r.buffEffectPct, defRow.buffEffectPct),
      max: clampNonNegativeInt(r.max, defRow.max),
    };
  });
  return setCachedConfig(secretariesConfigCache, raw, {
    switchOn: typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    levels,
  });
}

export function getSecretaryLevelPriority(
  levelId?: SecretaryLevelId | null
): number {
  if (levelId === 'L3') return 3;
  if (levelId === 'L2') return 2;
  if (levelId === 'L1') return 1;
  return 0;
}

export function getSecretaryLevelDef(
  levelId: SecretaryLevelId,
  rawCfg?: Partial<SecretariesConfig> | null
): SecretaryLevelDef {
  const cfg = sanitizeSecretariesConfig(rawCfg);
  return (
    cfg.levels.find((l) => l.id === levelId) ??
    DEFAULT_SECRETARIES_CONFIG.levels.find((l) => l.id === levelId) ??
    DEFAULT_SECRETARIES_CONFIG.levels[2]
  );
}

export function getSecretaryLevelDisplayName(
  level: SecretaryLevelDef,
  lang: 'vi' | 'en'
): string {
  return lang === 'en' ? level.nameEn : level.nameVi;
}

export function isValidSecretaryPosting(v: unknown): v is SecretaryPosting {
  return v === 'with_fleet' || v === 'with_commander' || v === 'at_hq';
}

export function isValidSecretaryLevelId(v: unknown): v is SecretaryLevelId {
  return v === 'L3' || v === 'L2' || v === 'L1';
}

export function sanitizePilotSecretaries(
  raw?: unknown
): SecretaryAssignment[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: SecretaryAssignment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const admiralId =
      typeof rec.admiralId === 'string' ? rec.admiralId.trim() : '';
    if (!admiralId || seen.has(admiralId)) continue;
    if (!isValidSecretaryLevelId(rec.levelId)) continue;
    const posting: SecretaryPosting = isValidSecretaryPosting(rec.posting)
      ? rec.posting
      : 'with_fleet';
    const appointedDay =
      typeof rec.appointedDay === 'number' && Number.isFinite(rec.appointedDay)
        ? Math.max(0, Math.floor(rec.appointedDay))
        : undefined;
    seen.add(admiralId);
    out.push({
      admiralId,
      levelId: rec.levelId,
      posting,
      ...(appointedDay !== undefined ? { appointedDay } : {}),
    });
  }
  return out;
}

export interface OfficerCommanderSeat {
  fleet: Fleet;
  rank: FleetRank;
  seatIndex: number;
}

/**
 * Checks if `admiralId` holds an active command seat (captain, vice, or officer)
 * on an existing VSS Commander fleet (`faction === 'ally' && kind === 'commander'`).
 */
export function findOfficerCommanderSeat(
  pilot: Pick<PilotAccount, 'fleets'>,
  admiralId: string
): OfficerCommanderSeat | null {
  if (!admiralId || !pilot.fleets?.ally) return null;
  for (const fleet of pilot.fleets.ally) {
    if (fleet.faction !== 'ally' || fleet.kind !== 'commander') continue;
    if (fleet.admiralId === admiralId) {
      return { fleet, rank: 'captain', seatIndex: 0 };
    }
    const vices = fleet.command?.vices ?? [];
    for (let i = 0; i < vices.length; i += 1) {
      if (vices[i] === admiralId) {
        return { fleet, rank: 'vice', seatIndex: i };
      }
    }
    const officers = fleet.command?.officers ?? [];
    for (let i = 0; i < officers.length; i += 1) {
      if (officers[i] === admiralId) {
        return { fleet, rank: 'officer', seatIndex: i };
      }
    }
  }
  return null;
}

export function isEligibleForSecretary(
  pilot: Pick<PilotAccount, 'fleets'>,
  admiralId: string
): boolean {
  return findOfficerCommanderSeat(pilot, admiralId) !== null;
}

/**
 * A7: Removes any secretary entry whose officer is no longer seated on an
 * existing VSS Commander fleet (unseated or fleet lost).
 */
export function pruneOrphanSecretaries(pilot: PilotAccount): PilotAccount {
  const list = pilot.secretaries;
  if (!Array.isArray(list) || list.length === 0) return pilot;
  const kept = list.filter((entry) =>
    isEligibleForSecretary(pilot, entry.admiralId)
  );
  if (kept.length === list.length) return pilot;
  return {
    ...pilot,
    secretaries: kept,
  };
}

export function getSecretaryAssignment(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'>,
  admiralId: string
): SecretaryAssignment | null {
  if (!admiralId || !Array.isArray(pilot.secretaries)) return null;
  const found = pilot.secretaries.find((s) => s.admiralId === admiralId);
  if (!found) return null;
  if (!isEligibleForSecretary(pilot, admiralId)) return null;
  return found;
}

export function getSecretaryUsageByLevel(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'>,
  rawCfg?: Partial<SecretariesConfig> | null
): Record<SecretaryLevelId, { used: number; max: number; level: SecretaryLevelDef }> {
  const cfg = sanitizeSecretariesConfig(rawCfg);
  const counts: Record<SecretaryLevelId, number> = { L3: 0, L2: 0, L1: 0 };
  for (const s of pilot.secretaries ?? []) {
    if (!isEligibleForSecretary(pilot, s.admiralId)) continue;
    if (s.levelId === 'L3' || s.levelId === 'L2' || s.levelId === 'L1') {
      counts[s.levelId] += 1;
    }
  }
  const byId = new Map(cfg.levels.map((l) => [l.id, l]));
  return {
    L3: { used: counts.L3, max: byId.get('L3')!.max, level: byId.get('L3')! },
    L2: { used: counts.L2, max: byId.get('L2')!.max, level: byId.get('L2')! },
    L1: { used: counts.L1, max: byId.get('L1')!.max, level: byId.get('L1')! },
  };
}

export type SecretaryActionReason =
  | 'disabled'
  | 'not_eligible'
  | 'max_reached'
  | 'not_secretary'
  | 'invalid_level'
  | 'invalid_posting';

export interface SecretaryActionResult {
  ok: boolean;
  reason?: SecretaryActionReason;
  pilot: PilotAccount;
  assignment?: SecretaryAssignment;
}

export function appointSecretary(
  pilot: PilotAccount,
  admiralId: string,
  levelId: SecretaryLevelId,
  adminConfig?: Partial<AdminConfig> | null,
  currentDay?: number
): SecretaryActionResult {
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (!cfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  if (!isValidSecretaryLevelId(levelId)) {
    return { ok: false, reason: 'invalid_level', pilot };
  }
  const cleaned = pruneOrphanSecretaries(pilot);
  if (!isEligibleForSecretary(cleaned, admiralId)) {
    return { ok: false, reason: 'not_eligible', pilot: cleaned };
  }

  const currentList = cleaned.secretaries ?? [];
  const existing = currentList.find((s) => s.admiralId === admiralId);
  const levelDef = getSecretaryLevelDef(levelId, cfg);

  // Count how many OTHER people already hold `levelId`
  const usedByOthers = currentList.filter(
    (s) => s.levelId === levelId && s.admiralId !== admiralId
  ).length;
  if (usedByOthers >= levelDef.max) {
    return { ok: false, reason: 'max_reached', pilot: cleaned };
  }

  const dayVal =
    typeof currentDay === 'number' && Number.isFinite(currentDay)
      ? Math.max(0, Math.floor(currentDay))
      : Math.max(0, Math.floor(cleaned.worldClock?.worldDay ?? 0));

  const nextAssignment: SecretaryAssignment = {
    admiralId,
    levelId,
    posting: existing?.posting ?? 'with_fleet',
    appointedDay: existing?.appointedDay ?? dayVal,
  };

  const nextList = existing
    ? currentList.map((s) => (s.admiralId === admiralId ? nextAssignment : s))
    : [...currentList, nextAssignment];

  return {
    ok: true,
    assignment: nextAssignment,
    pilot: {
      ...cleaned,
      secretaries: nextList,
    },
  };
}

export function setSecretaryPosting(
  pilot: PilotAccount,
  admiralId: string,
  posting: SecretaryPosting,
  adminConfig?: Partial<AdminConfig> | null
): SecretaryActionResult {
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (!cfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  if (!isValidSecretaryPosting(posting)) {
    return { ok: false, reason: 'invalid_posting', pilot };
  }
  const cleaned = pruneOrphanSecretaries(pilot);
  const currentList = cleaned.secretaries ?? [];
  const existing = currentList.find((s) => s.admiralId === admiralId);
  if (!existing) {
    return { ok: false, reason: 'not_secretary', pilot: cleaned };
  }
  const updated: SecretaryAssignment = { ...existing, posting };
  return {
    ok: true,
    assignment: updated,
    pilot: {
      ...cleaned,
      secretaries: currentList.map((s) =>
        s.admiralId === admiralId ? updated : s
      ),
    },
  };
}

export function dismissSecretary(
  pilot: PilotAccount,
  admiralId: string
): SecretaryActionResult {
  const cleaned = pruneOrphanSecretaries(pilot);
  const currentList = cleaned.secretaries ?? [];
  if (!currentList.some((s) => s.admiralId === admiralId)) {
    return { ok: false, reason: 'not_secretary', pilot: cleaned };
  }
  return {
    ok: true,
    pilot: {
      ...cleaned,
      secretaries: currentList.filter((s) => s.admiralId !== admiralId),
    },
  };
}

function isLeaderInTransitOnFleet(
  fleet: Fleet,
  admiralId: string,
  currentDay?: number
): boolean {
  const transit = fleet.command?.transit;
  if (!Array.isArray(transit) || transit.length === 0) return false;
  const entry = transit.find((t) => t.admiralId === admiralId);
  if (!entry) return false;
  if (currentDay === undefined || !Number.isFinite(currentDay)) return false;
  return Math.floor(currentDay) < entry.arriveDay;
}

export function getFleetSeatedOfficerIds(fleet: Fleet): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const push = (id: string | null | undefined) => {
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  push(fleet.admiralId);
  for (const v of fleet.command?.vices ?? []) push(v);
  for (const o of fleet.command?.officers ?? []) push(o);
  return ids;
}

export interface ResolvedActiveSecretary {
  assignment: SecretaryAssignment;
  levelDef: SecretaryLevelDef;
  fleet: Fleet;
}

/**
 * A2 + A3: Returns the SINGLE highest active 'with_fleet' secretary on `fleet`.
 * Only commander ally fleets can have active secretaries.
 * 'at_hq' and 'with_commander' secretaries do NOT grant fleet buffs.
 */
export function getHighestActiveSecretaryForFleet(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'> & {
    worldClock?: PilotAccount['worldClock'];
  },
  fleet: Fleet | null | undefined,
  adminConfig?: Partial<AdminConfig> | null,
  currentDay?: number
): ResolvedActiveSecretary | null {
  if (!fleet || fleet.faction !== 'ally' || fleet.kind !== 'commander') {
    return null;
  }
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (!cfg.switchOn) return null;
  if (!Array.isArray(pilot.secretaries) || pilot.secretaries.length === 0) {
    return null;
  }
  const day = currentDay ?? pilot.worldClock?.worldDay;
  const seatedIds = getFleetSeatedOfficerIds(fleet);
  let best: ResolvedActiveSecretary | null = null;
  let bestPrio = 0;

  for (const admId of seatedIds) {
    if (isLeaderInTransitOnFleet(fleet, admId, day)) continue;
    const assign = pilot.secretaries.find((s) => s.admiralId === admId);
    if (!assign || assign.posting !== 'with_fleet') continue;
    const prio = getSecretaryLevelPriority(assign.levelId);
    if (prio > bestPrio) {
      bestPrio = prio;
      best = {
        assignment: assign,
        levelDef: getSecretaryLevelDef(assign.levelId, cfg),
        fleet,
      };
    }
  }
  return best;
}

/**
 * A3: Across all fleets in a task force, only the SINGLE highest active 'with_fleet'
 * secretary counts.
 */
export function getHighestActiveSecretaryForFleets(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'> & {
    worldClock?: PilotAccount['worldClock'];
  },
  fleets: readonly Fleet[],
  adminConfig?: Partial<AdminConfig> | null,
  currentDay?: number
): ResolvedActiveSecretary | null {
  let best: ResolvedActiveSecretary | null = null;
  let bestPrio = 0;
  for (const fleet of fleets) {
    const candidate = getHighestActiveSecretaryForFleet(
      pilot,
      fleet,
      adminConfig,
      currentDay
    );
    if (!candidate) continue;
    const prio = getSecretaryLevelPriority(candidate.assignment.levelId);
    if (prio > bestPrio) {
      bestPrio = prio;
      best = candidate;
    }
  }
  return best;
}

/**
 * A2: All eligible secretaries posted `'with_commander'` whose own GEAR fights
 * beside the chỉ huy and keeps `statPct`.
 */
export function getWithCommanderSecretaries(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'>,
  adminConfig?: Partial<AdminConfig> | null
): ResolvedActiveSecretary[] {
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (!cfg.switchOn) return [];
  if (!Array.isArray(pilot.secretaries) || pilot.secretaries.length === 0) {
    return [];
  }
  const out: ResolvedActiveSecretary[] = [];
  for (const assignment of pilot.secretaries) {
    if (assignment.posting !== 'with_commander') continue;
    const seat = findOfficerCommanderSeat(pilot, assignment.admiralId);
    if (!seat) continue;
    out.push({
      assignment,
      levelDef: getSecretaryLevelDef(assignment.levelId, cfg),
      fleet: seat.fleet,
    });
  }
  // Highest level first for deterministic ordering
  out.sort(
    (a, b) =>
      getSecretaryLevelPriority(b.assignment.levelId) -
        getSecretaryLevelPriority(a.assignment.levelId) ||
      a.assignment.admiralId.localeCompare(b.assignment.admiralId)
  );
  return out;
}

/**
 * A6: Leader priority helper. Returns 3 (L3), 2 (L2), 1 (L1), or 0 (not secretary / switch off).
 */
export function getLeaderSecretaryPriority(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'>,
  admiralId: string | null | undefined,
  adminConfig?: Partial<AdminConfig> | null
): number {
  if (!admiralId) return 0;
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  if (!cfg.switchOn) return 0;
  const assign = getSecretaryAssignment(pilot, admiralId);
  if (!assign) return 0;
  return getSecretaryLevelPriority(assign.levelId);
}

export interface SecretaryTravelHoursResult {
  baseHours: number;
  rawSavedHours: number;
  savedHours: number;
  finalHours: number;
}

function roundHoursClean(h: number): number {
  const rounded = Math.round(h * 100) / 100;
  return Math.abs(rounded - Math.round(rounded)) < 1e-6
    ? Math.round(rounded)
    : rounded;
}

/**
 * A5: Travel time calculation in hours for trips with an active secretary.
 *   saved = max(trip * speedPct%, minSavedHours)
 *   finalHours = max(trip - saved, 1)
 * Examples for L3 (speedPct=20, minSavedHours=18):
 *   48h -> 30h (saved 18h)
 *   24h -> 6h  (saved 18h)
 *   10h -> 1h  (saved 9h)
 */
export function computeSecretaryTravelHours(
  baseHours: number,
  levelDef: Pick<SecretaryLevelDef, 'speedPct' | 'minSavedHours'>
): SecretaryTravelHoursResult {
  const safeBase = Math.max(0, Number.isFinite(baseHours) ? baseHours : 0);
  if (safeBase <= 0) {
    return { baseHours: 0, rawSavedHours: 0, savedHours: 0, finalHours: 0 };
  }
  const pctSaved = (safeBase * Math.max(0, levelDef.speedPct)) / 100;
  const rawSavedHours = Math.max(pctSaved, Math.max(0, levelDef.minSavedHours));
  const finalHours = roundHoursClean(Math.max(safeBase - rawSavedHours, 1));
  const savedHours = roundHoursClean(Math.max(0, safeBase - finalHours));
  return {
    baseHours: roundHoursClean(safeBase),
    rawSavedHours: roundHoursClean(rawSavedHours),
    savedHours,
    finalHours,
  };
}

export interface FleetTravelEtaInfo {
  isSecretaryHours: boolean;
  remainingHours: number;
  totalHours: number;
  savedHours: number;
  remainingDays: number;
}

/**
 * Shared ETA calculator so Dispatch screen, Fleet detail, Hạm đội screen,
 * and Task Force cards all show the exact same ETA and saved hours.
 */
export function getFleetTravelEtaInfo(
  fleet: Pick<
    Fleet,
    | 'status'
    | 'etaDay'
    | 'etaWorldDay'
    | 'travelTotalHours'
    | 'travelSavedHours'
    | 'travelStartWorldDay'
  >,
  currentWorldDay: number
): FleetTravelEtaInfo | null {
  if (fleet.status !== 'moving' && fleet.status !== 'joining') return null;
  const safeNow = Number.isFinite(currentWorldDay) ? Math.max(0, currentWorldDay) : 0;

  if (
    typeof fleet.etaWorldDay === 'number' &&
    Number.isFinite(fleet.etaWorldDay) &&
    typeof fleet.travelTotalHours === 'number' &&
    Number.isFinite(fleet.travelTotalHours)
  ) {
    const remHoursRaw = Math.max(0, (fleet.etaWorldDay - safeNow) * 24);
    const remainingHours =
      remHoursRaw <= 0 ? 0 : Math.max(1, Math.round(remHoursRaw));
    const savedHours = roundHoursClean(Math.max(0, fleet.travelSavedHours ?? 0));
    const totalHours = roundHoursClean(Math.max(1, fleet.travelTotalHours));
    return {
      isSecretaryHours: savedHours > 0,
      remainingHours,
      totalHours,
      savedHours,
      remainingDays: Math.max(0, Math.ceil(remainingHours / 24)),
    };
  }

  if (typeof fleet.etaDay === 'number' && Number.isFinite(fleet.etaDay)) {
    const remDays = Math.max(0, Math.ceil(fleet.etaDay - Math.floor(safeNow)));
    return {
      isSecretaryHours: false,
      remainingHours: remDays * 24,
      totalHours: remDays * 24,
      savedHours: 0,
      remainingDays: remDays,
    };
  }

  return null;
}

/**
 * A4: Multiplies ALL final combat stats of HER OWN GEAR ONLY by `(1 + statPct / 100)`.
 * Called after `applyBattleAdmiralEffectsToUnit` so all final stats are multiplied cleanly.
 */
export function applySecretaryStatBonusToUnit(
  unit: CombatUnit,
  statPctOverride?: number
): CombatUnit {
  const pct = statPctOverride ?? unit.secretaryStatPct ?? 0;
  if (!Number.isFinite(pct) || pct <= 0) return unit;
  const mult = 1 + pct / 100;
  const d = unit.derived;

  const nextMaxHp = Math.max(1, Math.round(d.maxHp * mult));
  const nextMaxShield = Math.max(0, Math.round(d.maxShield * mult));
  const nextMaxSp = Math.max(1, Math.round(d.maxSp * mult));
  const nextSpeed = Math.max(1, Math.round(d.speed * mult));
  const nextAtk = Math.max(1, Math.round(d.attackPower * mult));
  const nextDef = Math.max(0, Math.round(d.defenseRating * mult));
  const nextSkillPower = Math.max(1, Math.round(d.skillPower * mult));
  const nextDodge = Number((d.dodgeChance * mult).toFixed(2));
  const nextCrit = Number((d.critChance * mult).toFixed(2));
  const nextCritDmg =
    d.critDamagePct !== undefined
      ? Number((d.critDamagePct * mult).toFixed(2))
      : undefined;
  const nextAccuracy =
    d.accuracyPct !== undefined
      ? Number((d.accuracyPct * mult).toFixed(2))
      : undefined;

  return {
    ...unit,
    derived: {
      ...d,
      maxHp: nextMaxHp,
      maxShield: nextMaxShield,
      maxSp: nextMaxSp,
      speed: nextSpeed,
      attackPower: nextAtk,
      defenseRating: nextDef,
      skillPower: nextSkillPower,
      dodgeChance: nextDodge,
      critChance: nextCrit,
      ...(nextCritDmg !== undefined ? { critDamagePct: nextCritDmg } : {}),
      ...(nextAccuracy !== undefined ? { accuracyPct: nextAccuracy } : {}),
    },
    hp: nextMaxHp,
    shield: nextMaxShield,
    sp: Math.min(nextMaxSp, Math.max(0, Math.round(unit.sp * mult))),
    ...(unit.baseMaxShieldBeforeRoundMod !== undefined
      ? {
          baseMaxShieldBeforeRoundMod: Math.max(
            0,
            Math.round(unit.baseMaxShieldBeforeRoundMod * mult)
          ),
        }
      : {}),
  };
}

export interface SecretaryOverviewRow {
  assignment: SecretaryAssignment;
  level: SecretaryLevelDef;
  seat: OfficerCommanderSeat;
}

export interface SecretariesOverview {
  switchOn: boolean;
  levels: Array<{
    level: SecretaryLevelDef;
    used: number;
    max: number;
  }>;
  rows: SecretaryOverviewRow[];
}

export function getSecretariesOverview(
  pilot: Pick<PilotAccount, 'secretaries' | 'fleets'>,
  adminConfig?: Partial<AdminConfig> | null
): SecretariesOverview {
  const cfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
  const usage = getSecretaryUsageByLevel(pilot, cfg);
  const rows: SecretaryOverviewRow[] = [];
  for (const assignment of pilot.secretaries ?? []) {
    const seat = findOfficerCommanderSeat(pilot, assignment.admiralId);
    if (!seat) continue;
    rows.push({
      assignment,
      level: getSecretaryLevelDef(assignment.levelId, cfg),
      seat,
    });
  }
  rows.sort(
    (a, b) =>
      getSecretaryLevelPriority(b.assignment.levelId) -
        getSecretaryLevelPriority(a.assignment.levelId) ||
      a.seat.fleet.name.localeCompare(b.seat.fleet.name) ||
      a.assignment.admiralId.localeCompare(b.assignment.admiralId)
  );
  return {
    switchOn: cfg.switchOn,
    levels: cfg.levels.map((level) => ({
      level,
      used: usage[level.id].used,
      max: level.max,
    })),
    rows,
  };
}
