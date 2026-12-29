import { getMapNodeById } from '../data/maps';
import type {
  AdminConfig,
  BaseType,
  Fleet,
  FleetLogEntry,
  FleetRank,
  FleetRole,
  FleetStatus,
  PilotAccount,
  SecretaryLevelDef,
  TaskForce,
  TaskForceAssignedBy,
  TaskForceMission,
  TaskForceOriginRecord,
  TaskForcePendingMember,
  TaskForceRouteRef,
  TaskForceStatus,
} from '../types/game';
import {
  resolveAdmiralById,
  sanitizeAdmiralsConfig,
  type ResolvedAdmiral,
} from './admirals';
import {
  computeSecretaryTravelHours,
  getHighestActiveSecretaryForFleet,
  getLeaderSecretaryPriority,
  getSecretaryAssignment,
  getSecretaryLevelDef,
  getSecretaryLevelPriority,
  sanitizeSecretariesConfig,
} from './secretaries';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import {
  createDetachment,
  recallDetachment,
} from './detachments';
import {
  canSeeIntel,
  getBattleEnemyIntel,
  getEnemyIntelLevel,
} from './enemyFaction';
import {
  appendFleetLog,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getCommanderPosition,
  getEligibleFleetsForSector,
  getFleetSectorDisplayName,
  isCommanderFleet,
  isFleetLeaderInTransit,
  joinEscort,
  leaveEscort,
  orderMove,
  registerTaskForceDailyTickHook,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from './fleets';
import { getSectorFaction } from './frontline';
import { computeRoute } from './travel';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TaskForceWhenBusy = 'after' | 'now';

export interface TaskForceMemberInput {
  fleetId: string;
  gear: number;
  whenBusy: TaskForceWhenBusy;
}

export interface CreateTaskForceInput {
  members: TaskForceMemberInput[];
  /** Optional when `mission` ('border' | 'trade') is set. */
  targetSectorId?: string;
  /** Defaults to `'defend'` when omitted on a mission task force. */
  role?: FleetRole;
  days: number | null;
  name?: string;
  leaderId?: string | null;
  engageEarly?: boolean;
  /** CMDR-AUTO-2: Optional mission ('border' | 'trade'). */
  mission?: TaskForceMission;
  /** CMDR-AUTO-2: Optional base list for 'border' mission. */
  assignedBases?: string[];
  /** CMDR-AUTO-2: Optional route list for 'trade' mission. */
  assignedRoutes?: TaskForceRouteRef[];
  /** CMDR-AUTO-2: Who created the team ('commander' | 'auto'). */
  assignedBy?: TaskForceAssignedBy;
}

export type TaskForceRefusalReason =
  | 'disabled'
  | 'empty_members'
  | 'invalid_target'
  | 'duplicate_fleet'
  | 'not_found'
  | 'commander_fleet_only'
  | 'cannot_split_detachment'
  | 'already_in_task_force'
  | 'invalid_amount'
  | 'insufficient_ready_gear'
  | 'in_battle'
  | 'flagship_changing'
  | 'escort_min_required'
  | 'target_not_owned'
  | 'leader_required'
  | 'no_route'
  | 'invalid_leader'
  | 'dispatch_failed';

export interface CreateTaskForceResult {
  ok: boolean;
  reason?: TaskForceRefusalReason;
  fleetId?: string;
  pilot: PilotAccount;
  taskForce?: TaskForce;
}

export interface RecallTaskForceResult {
  ok: boolean;
  reason?: 'not_found';
  pilot: PilotAccount;
}

export interface RenameTaskForceResult {
  ok: boolean;
  reason?: 'not_found' | 'invalid_name';
  pilot: PilotAccount;
  taskForce?: TaskForce;
}

export interface TaskForceLeaderCandidate {
  admiralId: string;
  name: string;
  fleetId: string;
  fleetName: string;
  role: 'captain' | 'detachment_leader';
  tier: 'legendary' | 'recruit';
  scale: number;
  /** SEC-ALL A6: Optional seat rank and secretary level priority (L3=3, L2=2, L1=1, none=0). */
  seatRank?: FleetRank;
  secretaryPriority?: number;
}

export interface TaskForceMemberPreview {
  fleetId: string;
  ok: boolean;
  reason?: TaskForceRefusalReason;
  arriveDays: number | null;
  waitDays: number | null;
  leaderId: string | null;
  leaderName: string | null;
  wholeFleet: boolean;
  /** SEC-ALL A5: Optional travel hours when moving with an active secretary. */
  travelHours?: number | null;
  savedHours?: number;
  baseHours?: number;
}

export interface TaskForcePreviewResult {
  ok: boolean;
  reason?: TaskForceRefusalReason;
  fleetId?: string;
  members: TaskForceMemberPreview[];
  groupArriveDays: number | null;
  defaultName: string;
  leaderCandidates: TaskForceLeaderCandidate[];
  /** SEC-ALL A5: Group ETA in hours and saved hours when a secretary accelerates the task force. */
  groupArriveHours?: number | null;
  groupSavedHours?: number;
  secretaryLevel?: SecretaryLevelDef | null;
}

export type BaseDispatchStatusKind = 'attack' | 'pirate' | 'request' | 'normal';

export interface BaseDispatchStatus {
  kind: BaseDispatchStatusKind;
  requestedGear: number | null;
  suggestedGear: number | null;
  enemyGear: number | null;
  ownGear: number;
  deadlineDays: number | null;
  shieldPct: number;
  hpPct: number;
}

export interface TaskForceMemberView {
  fleetId: string;
  name: string;
  currentSectorId: string;
  targetSectorId: string | null;
  status: FleetStatus;
  readyGear: number;
  totalGear: number;
}

export interface TaskForceView {
  id: string;
  name: string;
  status: TaskForceStatus;
  role: FleetRole;
  targetSectorId: string;
  mission: TaskForceMission | null;
  /** Flat list of assigned places: base IDs for 'border', 'from->to' for 'trade', or [targetSectorId] for classic. */
  list: string[];
  assignedBases: string[];
  assignedRoutes: TaskForceRouteRef[];
  assignedBy: TaskForceAssignedBy;
  days: number | null;
  daysLeft: number | null;
  leaderId: string | null;
  leaderName: string | null;
  totalGear: number;
  members: TaskForceMemberView[];
}

function normalizeTaskForceMissionInput(input: CreateTaskForceInput): {
  mission: TaskForceMission | undefined;
  assignedBases: string[] | undefined;
  assignedRoutes: TaskForceRouteRef[] | undefined;
  assignedBy: TaskForceAssignedBy | undefined;
  role: FleetRole;
  cleanTarget: string;
} {
  const mission: TaskForceMission | undefined =
    input.mission === 'border' || input.mission === 'trade'
      ? input.mission
      : undefined;
  const role: FleetRole = input.role ?? 'defend';
  const assignedBy: TaskForceAssignedBy | undefined =
    input.assignedBy === 'auto' || input.assignedBy === 'commander'
      ? input.assignedBy
      : mission
        ? 'commander'
        : undefined;

  let assignedBases: string[] | undefined;
  if (mission === 'border' && Array.isArray(input.assignedBases)) {
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const b of input.assignedBases) {
      if (typeof b !== 'string') continue;
      const trimmed = b.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      clean.push(trimmed);
    }
    if (clean.length > 0) assignedBases = clean;
  }

  let assignedRoutes: TaskForceRouteRef[] | undefined;
  if (mission === 'trade' && Array.isArray(input.assignedRoutes)) {
    const seen = new Set<string>();
    const clean: TaskForceRouteRef[] = [];
    for (const r of input.assignedRoutes) {
      if (!r || typeof r !== 'object') continue;
      const a = typeof r.a === 'string' ? r.a.trim() : '';
      const b = typeof r.b === 'string' ? r.b.trim() : '';
      if (!a || !b || a === b) continue;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push({ a, b });
    }
    if (clean.length > 0) assignedRoutes = clean;
  }

  let cleanTarget =
    typeof input.targetSectorId === 'string' ? input.targetSectorId.trim() : '';
  if (!cleanTarget && mission === 'border' && assignedBases?.length === 1) {
    cleanTarget = assignedBases[0];
  }

  return {
    mission,
    assignedBases,
    assignedRoutes,
    assignedBy,
    role,
    cleanTarget,
  };
}

function getMissionLabel(mission: TaskForceMission, lang: 'vi' | 'en'): string {
  if (mission === 'border') {
    return lang === 'vi' ? 'giữ biên giới' : 'border defense';
  }
  return lang === 'vi' ? 'bảo vệ tuyến thương mại' : 'trade route guard';
}

function formatMissionListSummary(
  mission: TaskForceMission,
  assignedBases: readonly string[] | undefined,
  assignedRoutes: readonly TaskForceRouteRef[] | undefined,
  lang: 'vi' | 'en'
): string {
  if (mission === 'border') {
    if (!assignedBases || assignedBases.length === 0) {
      return lang === 'vi' ? 'toàn biên giới' : 'all borders';
    }
    return assignedBases
      .map((id) => getFleetSectorDisplayName(id, lang))
      .join(', ');
  }
  if (!assignedRoutes || assignedRoutes.length === 0) {
    return lang === 'vi' ? 'mọi tuyến thương mại' : 'all trade routes';
  }
  return assignedRoutes
    .map(
      (r) =>
        `${getFleetSectorDisplayName(r.a, lang)} - ${getFleetSectorDisplayName(r.b, lang)}`
    )
    .join(', ');
}

// ---------------------------------------------------------------------------
// Naming & Leader Helpers
// ---------------------------------------------------------------------------

function toAsciiLetters(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z]/g, '');
}

function titleAsciiPrefix(raw: string, len: number, fallback: string): string {
  const letters = toAsciiLetters(raw);
  const slice = letters.slice(0, len);
  if (!slice) return fallback;
  return slice.charAt(0).toUpperCase() + slice.slice(1).toLowerCase();
}

function stripFleetNamePrefix(rawName: string): string {
  const trimmed = rawName.trim();
  const stripped = trimmed.replace(/^vss\s+(?:commander\s+)?/i, '').trim();
  return toAsciiLetters(stripped).length > 0 ? stripped : trimmed;
}

/**
 * CMDR-1g ITEM 2:
 * Default name: `<first 3 ASCII letters of base>-<2 letters per source fleet>-<total GEAR>`
 * e.g. `Ely-FaVe-20`; for 4+ fleets: `Ely-4Ham-45`.
 */
export function formatDefaultTaskForceName(
  targetSectorId: string,
  sourceFleetNames: readonly string[],
  totalGear: number
): string {
  const baseDisplay =
    getMapNodeById(targetSectorId)?.name ??
    getFleetSectorDisplayName(targetSectorId, 'en') ??
    targetSectorId;
  const basePart = titleAsciiPrefix(baseDisplay, 3, 'Bas');
  const safeGear = Math.max(0, Math.floor(totalGear));
  if (sourceFleetNames.length >= 4) {
    return `${basePart}-${sourceFleetNames.length}Ham-${safeGear}`;
  }
  const fleetPart =
    sourceFleetNames
      .map((name) => titleAsciiPrefix(stripFleetNamePrefix(name), 2, 'Fl'))
      .join('') || 'Fl';
  return `${basePart}-${fleetPart}-${safeGear}`;
}

function getEffectiveStartSector(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): string {
  if (fleet.status === 'escort') {
    return (
      getCommanderPosition(pilot, adminConfig) ??
      getCapitalSectorIdForFaction(pilot, 'ally') ??
      fleet.locationId
    );
  }
  return fleet.locationId;
}

function getFleetBusyState(
  pilot: PilotAccount,
  fleet: Fleet,
  targetSectorId: string,
  currentDay: number
): { busy: boolean; waitDays: number | null; afterSectorId: string; inBattle: boolean; flagshipChanging: boolean } {
  const inBattle = fleet.status === 'in_battle';
  const flagshipChanging =
    fleet.flagshipChangeUntil !== undefined &&
    fleet.flagshipChangeUntil > currentDay;

  if (inBattle) {
    return {
      busy: true,
      waitDays: null,
      afterSectorId: fleet.locationId,
      inBattle: true,
      flagshipChanging,
    };
  }
  if (flagshipChanging) {
    return {
      busy: true,
      waitDays: Math.max(0, Math.floor(fleet.flagshipChangeUntil!) - currentDay),
      afterSectorId: fleet.locationId,
      inBattle: false,
      flagshipChanging: true,
    };
  }
  if (fleet.status === 'moving' || fleet.status === 'joining') {
    const waitDays =
      typeof fleet.etaDay === 'number' && Number.isFinite(fleet.etaDay)
        ? Math.max(0, Math.floor(fleet.etaDay) - currentDay)
        : null;
    const afterSectorId =
      fleet.status === 'moving' && fleet.targetId
        ? fleet.targetId
        : fleet.locationId;
    return {
      busy: true,
      waitDays,
      afterSectorId,
      inBattle: false,
      flagshipChanging: false,
    };
  }
  if (fleet.blockedBy) {
    return {
      busy: true,
      waitDays: null,
      afterSectorId: fleet.locationId,
      inBattle: false,
      flagshipChanging: false,
    };
  }
  if (
    fleet.status === 'at_base' &&
    fleet.locationId !== targetSectorId &&
    pilot.baseStates?.[fleet.locationId]?.underAttack === true
  ) {
    const raidDeadline = pilot.baseStates?.[fleet.locationId]?.raidDeadlineDay;
    const waitDays =
      typeof raidDeadline === 'number' && Number.isFinite(raidDeadline)
        ? Math.max(0, Math.floor(raidDeadline) - currentDay)
        : null;
    return {
      busy: true,
      waitDays,
      afterSectorId: fleet.locationId,
      inBattle: false,
      flagshipChanging: false,
    };
  }

  return {
    busy: false,
    waitDays: 0,
    afterSectorId: fleet.locationId,
    inBattle: false,
    flagshipChanging: false,
  };
}

function rankPriority(rank: FleetRank): number {
  if (rank === 'captain') return 4;
  if (rank === 'vice') return 3;
  if (rank === 'officer') return 2;
  return 1;
}

/**
 * Picks the best free vice / officer / reserve on `fleet` to lead a detachment.
 * Never picks `fleet.admiralId` (captain stays on the source fleet) or anyone in transit.
 */
export function pickBestFreeDetachmentLeader(
  pilot: PilotAccount,
  fleet: Fleet,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): { admiralId: string; name: string; rank: FleetRank; resolved: ResolvedAdmiral } | null {
  if (!fleet.command) return null;
  const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const candidates: Array<{
    admiralId: string;
    rank: FleetRank;
    resolved: ResolvedAdmiral;
    poolPrio: number;
    secPrio: number;
  }> = [];
  const seen = new Set<string>();

  const consider = (id: string | null | undefined, rank: FleetRank, poolPrio: number) => {
    if (!id || seen.has(id) || id === fleet.admiralId) return;
    if (isFleetLeaderInTransit(fleet, id, currentDay)) return;
    const resolved = resolveAdmiralById(pilot, id, admCfg);
    if (!resolved) return;
    seen.add(id);
    const secPrio = getLeaderSecretaryPriority(pilot, id, adminConfig);
    candidates.push({ admiralId: id, rank, resolved, poolPrio, secPrio });
  };

  for (const id of fleet.command.vices) consider(id, 'vice', 3);
  for (const id of fleet.command.officers) consider(id, 'officer', 2);
  for (const id of fleet.command.reserve) consider(id, 'officer', 1);

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (b.secPrio !== a.secPrio) return b.secPrio - a.secPrio;
    const aLeg = a.resolved.tier === 'legendary' ? 1 : 0;
    const bLeg = b.resolved.tier === 'legendary' ? 1 : 0;
    if (bLeg !== aLeg) return bLeg - aLeg;
    if (b.resolved.scale !== a.resolved.scale) {
      return b.resolved.scale - a.resolved.scale;
    }
    if (b.poolPrio !== a.poolPrio) return b.poolPrio - a.poolPrio;
    if (rankPriority(b.rank) !== rankPriority(a.rank)) {
      return rankPriority(b.rank) - rankPriority(a.rank);
    }
    return a.admiralId.localeCompare(b.admiralId);
  });

  const best = candidates[0];
  return {
    admiralId: best.admiralId,
    name: best.resolved.name,
    rank: best.rank,
    resolved: best.resolved,
  };
}

function candidateSeatScore(c: TaskForceLeaderCandidate): number {
  if (c.seatRank === 'captain') return 3;
  if (c.seatRank === 'vice') return 2;
  if (c.seatRank === 'officer') return 1;
  return c.role === 'captain' ? 3 : 2;
}

function pickBestLeaderCandidate(
  candidates: readonly TaskForceLeaderCandidate[]
): TaskForceLeaderCandidate | null {
  if (candidates.length === 0) return null;
  const anySecretary = candidates.some((c) => (c.secretaryPriority ?? 0) > 0);
  const sorted = [...candidates].sort((a, b) => {
    const aSec = a.secretaryPriority ?? 0;
    const bSec = b.secretaryPriority ?? 0;
    if (bSec !== aSec) return bSec - aSec;
    if (anySecretary) {
      const seatDiff = candidateSeatScore(b) - candidateSeatScore(a);
      if (seatDiff !== 0) return seatDiff;
    }
    const aLeg = a.tier === 'legendary' ? 1 : 0;
    const bLeg = b.tier === 'legendary' ? 1 : 0;
    if (bLeg !== aLeg) return bLeg - aLeg;
    if (b.scale !== a.scale) return b.scale - a.scale;
    const seatDiff = candidateSeatScore(b) - candidateSeatScore(a);
    if (seatDiff !== 0) return seatDiff;
    return a.admiralId.localeCompare(b.admiralId);
  });
  return sorted[0];
}

function clearFleetCurrentJobForNow(
  pilot: PilotAccount,
  fleetId: string
): PilotAccount {
  if (!pilot.fleets) return pilot;
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';
  let changed = false;
  const nextAlly = pilot.fleets.ally.map((f) => {
    if (f.id !== fleetId) return f;
    changed = true;
    const {
      targetId: _t,
      etaDay: _e,
      route: _r,
      currentLegIndex: _ci,
      legStartDay: _ls,
      moveStartDay: _ms,
      orderedBy: _ob,
      recallHomeAfterLeg: _rh,
      currentOrder: _co,
      pendingOrder: _po,
      blockedBy: _bb,
      finalGoal: _fg,
      ...rest
    } = f;
    const nextStatus =
      f.status === 'moving' || f.status === 'joining'
        ? f.locationId === capitalId
          ? 'capital'
          : 'at_base'
        : f.status;
    return {
      ...rest,
      status: nextStatus,
    };
  });
  if (!changed) return pilot;
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
    },
  };
}

function isFleetAlreadyInAnyTaskForce(
  pilot: PilotAccount,
  fleet: Fleet
): boolean {
  if (fleet.taskForceId) return true;
  if (!Array.isArray(pilot.taskForces)) return false;
  return pilot.taskForces.some(
    (tf) =>
      tf.memberFleetIds.includes(fleet.id) ||
      Boolean(tf.pendingMembers?.some((pm) => pm.sourceFleetId === fleet.id))
  );
}

function countActiveEscortFleets(pilot: PilotAccount): number {
  if (!pilot.fleets) return 0;
  return getCommanderFleets(pilot.fleets.ally).filter(
    (f) =>
      !f.detachedFrom &&
      (f.status === 'escort' ||
        f.status === 'joining' ||
        (f.status === 'in_battle' && f.preBattleStatus === 'escort'))
  ).length;
}

function isMemberArrivedAtTarget(
  pilot: PilotAccount,
  fleetId: string,
  targetSectorId: string
): boolean {
  const f = pilot.fleets?.ally.find((fl) => fl.id === fleetId);
  if (!f) return false;
  if (f.status === 'moving' || f.status === 'joining') return false;
  return f.locationId === targetSectorId;
}

interface ValidatedMemberPlan {
  input: TaskForceMemberInput;
  fleet: Fleet;
  count: number;
  wholeFleet: boolean;
  busy: boolean;
  waitDays: number | null;
  travelDays: number;
  arriveDays: number | null;
  startSectorId: string;
  pickedLeader: {
    admiralId: string;
    name: string;
    rank: FleetRank;
    resolved: ResolvedAdmiral;
  } | null;
}

function validateTaskForceMembers(
  pilot: PilotAccount,
  input: CreateTaskForceInput,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  firstReason?: TaskForceRefusalReason;
  firstFleetId?: string;
  plans: ValidatedMemberPlan[];
  memberPreviews: TaskForceMemberPreview[];
  leaderCandidates: TaskForceLeaderCandidate[];
  defaultName: string;
  highestSecretary: SecretaryLevelDef | null;
} {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const effectiveAdmin: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const norm = normalizeTaskForceMissionInput(input);
  const { mission, assignedBases, assignedRoutes, role: effectiveRole, cleanTarget } = norm;

  const sourceNames: string[] = [];
  let totalGear = 0;
  const membersInput = Array.isArray(input.members) ? input.members : [];
  for (const m of membersInput) {
    const fl = pilot.fleets?.ally.find((f) => f.id === m.fleetId);
    if (fl) sourceNames.push(fl.name);
    totalGear += Math.max(0, Math.floor(m.gear || 0));
  }
  const nameAnchor =
    cleanTarget ||
    assignedBases?.[0] ||
    assignedRoutes?.[0]?.a ||
    (mission === 'border' ? 'Bien' : mission === 'trade' ? 'Thuong' : 'base');
  const defaultName = formatDefaultTaskForceName(
    nameAnchor,
    sourceNames,
    totalGear
  );

  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) {
    return {
      ok: false,
      firstReason: 'disabled',
      plans: [],
      memberPreviews: [],
      leaderCandidates: [],
      defaultName,
      highestSecretary: null,
    };
  }
  if (membersInput.length === 0) {
    return {
      ok: false,
      firstReason: 'empty_members',
      plans: [],
      memberPreviews: [],
      leaderCandidates: [],
      defaultName,
      highestSecretary: null,
    };
  }
  if (!mission && !cleanTarget) {
    return {
      ok: false,
      firstReason: 'invalid_target',
      plans: [],
      memberPreviews: [],
      leaderCandidates: [],
      defaultName,
      highestSecretary: null,
    };
  }

  let escortRemaining = countActiveEscortFleets(pilot);
  const seenFleetIds = new Set<string>();
  const plans: ValidatedMemberPlan[] = [];
  const memberPreviews: TaskForceMemberPreview[] = [];
  const leaderCandidates: TaskForceLeaderCandidate[] = [];
  const seenCandidateIds = new Set<string>();
  let firstReason: TaskForceRefusalReason | undefined;
  let firstFleetId: string | undefined;

  const failMember = (
    fleetId: string,
    reason: TaskForceRefusalReason,
    wholeFleet = true
  ) => {
    if (!firstReason) {
      firstReason = reason;
      firstFleetId = fleetId;
    }
    memberPreviews.push({
      fleetId,
      ok: false,
      reason,
      arriveDays: null,
      waitDays: null,
      leaderId: null,
      leaderName: null,
      wholeFleet,
    });
  };

  for (const m of membersInput) {
    const fleetId = typeof m.fleetId === 'string' ? m.fleetId.trim() : '';
    if (!fleetId) {
      failMember('', 'not_found');
      continue;
    }
    if (seenFleetIds.has(fleetId)) {
      failMember(fleetId, 'duplicate_fleet');
      continue;
    }
    seenFleetIds.add(fleetId);

    const allyFleet = pilot.fleets?.ally.find((f) => f.id === fleetId);
    const enemyFleet = allyFleet
      ? undefined
      : pilot.fleets?.enemy.find((f) => f.id === fleetId);
    if (!allyFleet && !enemyFleet) {
      failMember(fleetId, 'not_found');
      continue;
    }
    if (!allyFleet || !isCommanderFleet(allyFleet)) {
      failMember(fleetId, 'commander_fleet_only');
      continue;
    }
    if (allyFleet.detachedFrom) {
      failMember(fleetId, 'cannot_split_detachment');
      continue;
    }
    if (isFleetAlreadyInAnyTaskForce(pilot, allyFleet)) {
      failMember(fleetId, 'already_in_task_force');
      continue;
    }

    const ready = Math.max(0, Math.floor(allyFleet.pool.ready));
    const count = Math.floor(m.gear);
    if (!Number.isFinite(count) || count < 1) {
      failMember(fleetId, 'invalid_amount');
      continue;
    }
    if (count > ready) {
      failMember(fleetId, 'insufficient_ready_gear');
      continue;
    }
    const wholeFleet = count >= ready;

    const busyState = getFleetBusyState(pilot, allyFleet, cleanTarget, currentDay);
    if (m.whenBusy === 'now') {
      if (busyState.inBattle) {
        failMember(fleetId, 'in_battle', wholeFleet);
        continue;
      }
      if (busyState.flagshipChanging) {
        failMember(fleetId, 'flagship_changing', wholeFleet);
        continue;
      }
    }

    // Escort minimum check across all escort members collectively
    const isEscortMember =
      allyFleet.status === 'escort' ||
      allyFleet.status === 'joining' ||
      (allyFleet.status === 'in_battle' && allyFleet.preBattleStatus === 'escort');
    if (isEscortMember) {
      const losesEscortSlot = wholeFleet || ready - count <= 0;
      if (losesEscortSlot) {
        if (escortRemaining - 1 < cmdrCfg.escortMin) {
          failMember(fleetId, 'escort_min_required', wholeFleet);
          continue;
        }
        escortRemaining -= 1;
      } else if (escortRemaining < cmdrCfg.escortMin) {
        failMember(fleetId, 'escort_min_required', wholeFleet);
        continue;
      }
    }

    const startSectorId =
      busyState.busy && m.whenBusy === 'after'
        ? busyState.afterSectorId
        : getEffectiveStartSector(pilot, allyFleet, effectiveAdmin);
    const hasSingleTarget = cleanTarget.length > 0;
    const isOtherBase = hasSingleTarget && cleanTarget !== startSectorId;

    // Ownership check (only when a single target sector is specified)
    if (hasSingleTarget) {
      const targetFaction = getSectorFaction(pilot, cleanTarget);
      if (!wholeFleet && targetFaction !== 'allied') {
        failMember(fleetId, 'target_not_owned', false);
        continue;
      }
      if (wholeFleet && isOtherBase && effectiveRole !== 'assault' && targetFaction !== 'allied') {
        failMember(fleetId, 'target_not_owned', true);
        continue;
      }
    }

    // Route & arrival days check
    let travelDays = 0;
    if (isOtherBase) {
      const route = computeRoute(
        pilot,
        'ally',
        startSectorId,
        cleanTarget,
        allyFleet,
        effectiveAdmin
      );
      if (!route) {
        failMember(fleetId, 'no_route', wholeFleet);
        continue;
      }
      travelDays = Math.max(1, Math.floor(route.totalDays));
    }

    // Leader selection
    let pickedLeader: ValidatedMemberPlan['pickedLeader'] = null;
    let memberLeaderId: string | null = null;
    let memberLeaderName: string | null = null;

    if (wholeFleet) {
      if (
        allyFleet.admiralId &&
        !isFleetLeaderInTransit(allyFleet, allyFleet.admiralId, currentDay)
      ) {
        const cap = resolveAdmiralById(pilot, allyFleet.admiralId, admCfg);
        if (cap) {
          memberLeaderId = cap.id;
          memberLeaderName = cap.name;
          if (!seenCandidateIds.has(cap.id)) {
            seenCandidateIds.add(cap.id);
            leaderCandidates.push({
              admiralId: cap.id,
              name: cap.name,
              fleetId: allyFleet.id,
              fleetName: allyFleet.name,
              role: 'captain',
              tier: cap.tier,
              scale: cap.scale,
              seatRank: 'captain',
              secretaryPriority: getLeaderSecretaryPriority(
                pilot,
                cap.id,
                effectiveAdmin
              ),
            });
          }
        }
      }
      // SEC-ALL A6: Seated vices/officers who are secretaries also qualify as TF leader candidates
      const considerSeatedSecretary = (
        id: string | null | undefined,
        seatRank: FleetRank
      ) => {
        if (!id || seenCandidateIds.has(id)) return;
        if (isFleetLeaderInTransit(allyFleet, id, currentDay)) return;
        const secPrio = getLeaderSecretaryPriority(pilot, id, effectiveAdmin);
        if (secPrio <= 0) return;
        const resolved = resolveAdmiralById(pilot, id, admCfg);
        if (!resolved) return;
        seenCandidateIds.add(resolved.id);
        leaderCandidates.push({
          admiralId: resolved.id,
          name: resolved.name,
          fleetId: allyFleet.id,
          fleetName: allyFleet.name,
          role: 'detachment_leader',
          tier: resolved.tier,
          scale: resolved.scale,
          seatRank,
          secretaryPriority: secPrio,
        });
      };
      for (const vId of allyFleet.command?.vices ?? []) {
        considerSeatedSecretary(vId, 'vice');
      }
      for (const oId of allyFleet.command?.officers ?? []) {
        considerSeatedSecretary(oId, 'officer');
      }
    } else {
      pickedLeader = pickBestFreeDetachmentLeader(
        pilot,
        allyFleet,
        currentDay,
        effectiveAdmin
      );
      if (isOtherBase && !pickedLeader) {
        failMember(fleetId, 'leader_required', false);
        continue;
      }
      if (pickedLeader) {
        memberLeaderId = pickedLeader.admiralId;
        memberLeaderName = pickedLeader.name;
        if (!seenCandidateIds.has(pickedLeader.admiralId)) {
          seenCandidateIds.add(pickedLeader.admiralId);
          leaderCandidates.push({
            admiralId: pickedLeader.admiralId,
            name: pickedLeader.name,
            fleetId: allyFleet.id,
            fleetName: allyFleet.name,
            role: 'detachment_leader',
            tier: pickedLeader.resolved.tier,
            scale: pickedLeader.resolved.scale,
            seatRank: pickedLeader.rank,
            secretaryPriority: getLeaderSecretaryPriority(
              pilot,
              pickedLeader.admiralId,
              effectiveAdmin
            ),
          });
        }
      }
    }

    const waitDays: number | null =
      busyState.busy && m.whenBusy === 'after' ? busyState.waitDays : 0;
    const arriveDays: number | null =
      waitDays === null ? null : waitDays + travelDays;

    plans.push({
      input: m,
      fleet: allyFleet,
      count,
      wholeFleet,
      busy: busyState.busy,
      waitDays,
      travelDays,
      arriveDays,
      startSectorId,
      pickedLeader,
    });
    memberPreviews.push({
      fleetId: allyFleet.id,
      ok: true,
      arriveDays,
      waitDays,
      leaderId: memberLeaderId,
      leaderName: memberLeaderName,
      wholeFleet,
    });
  }

  // SEC-ALL A3 + A5: Resolve single highest active 'with_fleet' secretary across all participating members
  const secCfg = sanitizeSecretariesConfig(effectiveAdmin.secretaries);
  let highestSecretary: SecretaryLevelDef | null = null;
  let highestSecPrio = 0;
  if (secCfg.switchOn) {
    for (const plan of plans) {
      if (plan.wholeFleet) {
        const res = getHighestActiveSecretaryForFleet(
          pilot,
          plan.fleet,
          effectiveAdmin,
          currentDay
        );
        if (res) {
          const prio = getSecretaryLevelPriority(res.levelDef.id);
          if (prio > highestSecPrio) {
            highestSecPrio = prio;
            highestSecretary = res.levelDef;
          }
        }
      } else if (plan.pickedLeader) {
        const assign = getSecretaryAssignment(pilot, plan.pickedLeader.admiralId);
        if (assign && assign.posting === 'with_fleet') {
          const prio = getSecretaryLevelPriority(assign.levelId);
          if (prio > highestSecPrio) {
            highestSecPrio = prio;
            highestSecretary = getSecretaryLevelDef(assign.levelId, secCfg);
          }
        }
      }
    }
  }

  if (highestSecretary) {
    const planByFleet = new Map(plans.map((p) => [p.fleet.id, p]));
    for (const preview of memberPreviews) {
      if (!preview.ok) continue;
      const plan = planByFleet.get(preview.fleetId);
      if (!plan || plan.travelDays <= 0) continue;
      const baseHours = plan.travelDays * 24;
      const calc = computeSecretaryTravelHours(baseHours, highestSecretary);
      preview.baseHours = calc.baseHours;
      preview.savedHours = calc.savedHours;
      preview.travelHours =
        plan.waitDays === null ? null : plan.waitDays * 24 + calc.finalHours;
      if (plan.waitDays !== null) {
        preview.arriveDays = plan.waitDays + Math.ceil(calc.finalHours / 24);
      }
    }
  }

  return {
    ok: firstReason === undefined && plans.length === membersInput.length,
    firstReason,
    firstFleetId,
    plans,
    memberPreviews,
    leaderCandidates,
    defaultName,
    highestSecretary,
  };
}

// ---------------------------------------------------------------------------
// ITEM 2 — createTaskForce
// ---------------------------------------------------------------------------

/**
 * CMDR-1g ITEM 2: Creates a commander task force gathering GEAR from one or more
 * VSS Commander fleets under one leader.
 * All members are validated BEFORE any state changes: any refusal leaves `pilot` unchanged.
 */
export function createTaskForce(
  pilot: PilotAccount,
  input: CreateTaskForceInput,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
    rng?: () => number;
  }
): CreateTaskForceResult {
  const safeDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const effectiveAdmin: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const norm = normalizeTaskForceMissionInput(input);
  const {
    mission,
    assignedBases,
    assignedRoutes,
    assignedBy,
    role: effectiveRole,
    cleanTarget,
  } = norm;

  const check = validateTaskForceMembers(pilot, input, safeDay, effectiveAdmin);
  if (!check.ok) {
    return {
      ok: false,
      reason: check.firstReason ?? 'dispatch_failed',
      ...(check.firstFleetId ? { fleetId: check.firstFleetId } : {}),
      pilot,
    };
  }

  // ITEM 4: leaderId must be a captain of a whole member fleet or leader of a detached part
  let resolvedLeaderId: string | null = null;
  if (typeof input.leaderId === 'string' && input.leaderId.trim().length > 0) {
    const cleanLeader = input.leaderId.trim();
    const valid = check.leaderCandidates.some((c) => c.admiralId === cleanLeader);
    if (!valid) {
      return { ok: false, reason: 'invalid_leader', pilot };
    }
    resolvedLeaderId = cleanLeader;
  } else {
    resolvedLeaderId = pickBestLeaderCandidate(check.leaderCandidates)?.admiralId ?? null;
  }

  const tfName =
    typeof input.name === 'string' && input.name.trim().length > 0
      ? input.name.trim().slice(0, 48)
      : check.defaultName;
  const tfDays =
    typeof input.days === 'number' && Number.isFinite(input.days) && input.days >= 1
      ? Math.floor(input.days)
      : null;
  const engageEarly = input.engageEarly === true;

  const existingIds = new Set((pilot.taskForces ?? []).map((tf) => tf.id));
  let seq = (pilot.taskForces?.length ?? 0) + 1;
  let tfId = `tf_${safeDay}_${seq}`;
  while (existingIds.has(tfId)) {
    seq += 1;
    tfId = `tf_${safeDay}_${seq}`;
  }

  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';
  let workingPilot = pilot;
  const memberFleetIds: string[] = [];
  const originByFleetId: Record<string, TaskForceOriginRecord> = {};
  const pendingMembers: TaskForcePendingMember[] = [];

  for (const plan of check.plans) {
    const curFleet = workingPilot.fleets?.ally.find((f) => f.id === plan.fleet.id);
    if (!curFleet) {
      return { ok: false, reason: 'not_found', fleetId: plan.fleet.id, pilot };
    }

    // Queue if busy and whenBusy === 'after'
    if (plan.busy && plan.input.whenBusy === 'after') {
      pendingMembers.push({
        sourceFleetId: curFleet.id,
        gear: plan.count,
        wholeFleet: plan.wholeFleet,
        ...(plan.pickedLeader ? { leaderId: plan.pickedLeader.admiralId } : {}),
      });
      continue;
    }

    // Drop current job if busy and whenBusy === 'now'
    if (plan.busy && plan.input.whenBusy === 'now') {
      workingPilot = clearFleetCurrentJobForNow(workingPilot, curFleet.id);
    }

    const readyFleet = workingPilot.fleets?.ally.find((f) => f.id === curFleet.id);
    if (!readyFleet) {
      return { ok: false, reason: 'not_found', fleetId: plan.fleet.id, pilot };
    }

    if (plan.wholeFleet) {
      const originStatus: 'capital' | 'at_base' | 'escort' =
        readyFleet.status === 'escort'
          ? 'escort'
          : readyFleet.locationId === capitalId
            ? 'capital'
            : 'at_base';
      const originSectorId = getEffectiveStartSector(
        workingPilot,
        readyFleet,
        effectiveAdmin
      );
      originByFleetId[readyFleet.id] = {
        sectorId: originSectorId,
        status: originStatus,
        role: readyFleet.role,
      };

      if (!cleanTarget && mission) {
        // Multi-target / open-list mission TF: leave escort if needed, otherwise stay at station
        // so the daily mission runner can spread members across mission targets.
        if (readyFleet.status === 'escort') {
          const stationTarget =
            originSectorId && getSectorFaction(workingPilot, originSectorId) === 'allied'
              ? originSectorId
              : capitalId;
          const leaveRes = leaveEscort(
            workingPilot,
            readyFleet.id,
            stationTarget,
            effectiveRole,
            safeDay,
            effectiveAdmin,
            { bypassPriorityCheck: true }
          );
          if (!leaveRes.ok) {
            return {
              ok: false,
              reason: 'dispatch_failed',
              fleetId: readyFleet.id,
              pilot,
            };
          }
          workingPilot = leaveRes.pilot;
        } else {
          workingPilot = {
            ...workingPilot,
            fleets: workingPilot.fleets
              ? {
                  ...workingPilot.fleets,
                  ally: workingPilot.fleets.ally.map((f) => {
                    if (f.id !== readyFleet.id) return f;
                    const { orderedBy: _ob, smartAuto: _sa, ...restF } = f;
                    return {
                      ...restF,
                      role: effectiveRole,
                      status:
                        f.locationId === capitalId ? 'capital' : 'at_base',
                    };
                  }),
                }
              : workingPilot.fleets,
          };
        }
      } else if (readyFleet.status === 'escort') {
        const leaveRes = leaveEscort(
          workingPilot,
          readyFleet.id,
          cleanTarget,
          effectiveRole,
          safeDay,
          effectiveAdmin,
          {
            bypassPriorityCheck: true,
            secretaryOverride: check.highestSecretary,
          }
        );
        if (!leaveRes.ok) {
          return {
            ok: false,
            reason: 'dispatch_failed',
            fleetId: readyFleet.id,
            pilot,
          };
        }
        workingPilot = leaveRes.pilot;
      } else if (readyFleet.locationId !== cleanTarget) {
        const moveRes = orderMove(
          workingPilot,
          readyFleet.id,
          cleanTarget,
          effectiveRole,
          safeDay,
          fleetsCfg,
          {
            adminConfig: effectiveAdmin,
            bypassPriorityCheck: true,
            secretaryOverride: check.highestSecretary,
          }
        );
        if (!moveRes.ok) {
          return {
            ok: false,
            reason: 'dispatch_failed',
            fleetId: readyFleet.id,
            pilot,
          };
        }
        workingPilot = moveRes.pilot;
      } else {
        // Already at target base
        workingPilot = {
          ...workingPilot,
          fleets: workingPilot.fleets
            ? {
                ...workingPilot.fleets,
                ally: workingPilot.fleets.ally.map((f) =>
                  f.id === readyFleet.id
                    ? {
                        ...f,
                        role: effectiveRole,
                        status: cleanTarget === capitalId ? 'capital' : 'at_base',
                      }
                    : f
                ),
              }
            : workingPilot.fleets,
        };
      }

      // Tag fleet.taskForceId
      workingPilot = {
        ...workingPilot,
        fleets: workingPilot.fleets
          ? {
              ...workingPilot.fleets,
              ally: workingPilot.fleets.ally.map((f) =>
                f.id === readyFleet.id ? { ...f, taskForceId: tfId } : f
              ),
            }
          : workingPilot.fleets,
      };
      memberFleetIds.push(readyFleet.id);
    } else {
      // Partial member -> createDetachment (pass days = null so task force owns lifecycle)
      const detTarget = cleanTarget || plan.startSectorId;
      const detRes = createDetachment(
        workingPilot,
        readyFleet.id,
        plan.count,
        detTarget,
        effectiveRole,
        null,
        plan.pickedLeader?.admiralId ?? null,
        undefined,
        {
          currentDay: safeDay,
          adminConfig: effectiveAdmin,
          rng: opts?.rng,
          secretaryOverride: check.highestSecretary,
        }
      );
      if (!detRes.ok || !detRes.detachment) {
        return {
          ok: false,
          reason:
            detRes.reason === 'leader_required'
              ? 'leader_required'
              : detRes.reason === 'escort_min_required'
                ? 'escort_min_required'
                : detRes.reason === 'no_route'
                  ? 'no_route'
                  : 'dispatch_failed',
          fleetId: readyFleet.id,
          pilot,
        };
      }
      workingPilot = {
        ...detRes.pilot,
        fleets: detRes.pilot.fleets
          ? {
              ...detRes.pilot.fleets,
              ally: detRes.pilot.fleets.ally.map((f) =>
                f.id === detRes.detachment!.id ? { ...f, taskForceId: tfId } : f
              ),
            }
          : detRes.pilot.fleets,
      };
      memberFleetIds.push(detRes.detachment.id);
    }
  }

  const allArrived =
    pendingMembers.length === 0 &&
    memberFleetIds.length > 0 &&
    (!cleanTarget && mission
      ? true
      : memberFleetIds.every((id) =>
          isMemberArrivedAtTarget(workingPilot, id, cleanTarget)
        ));

  const taskForce: TaskForce = {
    id: tfId,
    name: tfName,
    targetSectorId: cleanTarget,
    role: effectiveRole,
    days: tfDays,
    leaderId: resolvedLeaderId,
    memberFleetIds,
    engageEarly,
    createdDay: safeDay,
    status: allArrived ? 'active' : 'gathering',
    ...(allArrived ? { activeDay: safeDay } : {}),
    ...(Object.keys(originByFleetId).length > 0 ? { originByFleetId } : {}),
    ...(pendingMembers.length > 0 ? { pendingMembers } : {}),
    ...(mission ? { mission } : {}),
    ...(assignedBases && assignedBases.length > 0 ? { assignedBases } : {}),
    ...(assignedRoutes && assignedRoutes.length > 0 ? { assignedRoutes } : {}),
    ...(assignedBy ? { assignedBy } : {}),
  };

  const totalGearSum = check.plans.reduce((s, p) => s + p.count, 0);
  let logTextVi: string;
  let logTextEn: string;
  if (mission) {
    const actorVi = assignedBy === 'auto' ? 'Tự động' : 'Chỉ huy';
    const actorEn = assignedBy === 'auto' ? 'Auto' : 'Commander';
    const mVi = getMissionLabel(mission, 'vi');
    const mEn = getMissionLabel(mission, 'en');
    const listVi = formatMissionListSummary(mission, assignedBases, assignedRoutes, 'vi');
    const listEn = formatMissionListSummary(mission, assignedBases, assignedRoutes, 'en');
    logTextVi = `${actorVi} giao đội ${tfName} (${totalGearSum} GEAR) nhiệm vụ ${mVi}: ${listVi}`;
    logTextEn = `${actorEn} assigned team ${tfName} (${totalGearSum} GEAR) to ${mEn}: ${listEn}`;
  } else {
    const targetVi = getFleetSectorDisplayName(cleanTarget, 'vi');
    const targetEn = getFleetSectorDisplayName(cleanTarget, 'en');
    logTextVi = `Chỉ huy lập đội tác chiến ${tfName} (${totalGearSum} GEAR) hướng tới ${targetVi}`;
    logTextEn = `Commander formed task force ${tfName} (${totalGearSum} GEAR) toward ${targetEn}`;
  }
  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction: 'ally',
    fleetId: memberFleetIds[0] ?? check.plans[0].fleet.id,
    kind: 'order_cmd',
    params: {
      taskForceId: tfId,
      taskForceName: tfName,
      targetSectorId: cleanTarget,
      gear: totalGearSum,
      ...(mission ? { mission } : {}),
      ...(assignedBy ? { assignedBy } : {}),
    },
    textVi: logTextVi,
    textEn: logTextEn,
  };

  workingPilot = {
    ...workingPilot,
    taskForces: [...(workingPilot.taskForces ?? []), taskForce],
    fleetLog: appendFleetLog(
      workingPilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  return { ok: true, pilot: workingPilot, taskForce };
}

// ---------------------------------------------------------------------------
// Rename
// ---------------------------------------------------------------------------

export function renameTaskForce(
  pilot: PilotAccount,
  taskForceId: string,
  name: string
): RenameTaskForceResult {
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 48) : '';
  if (!cleanName) return { ok: false, reason: 'invalid_name', pilot };
  const list = pilot.taskForces;
  if (!Array.isArray(list)) return { ok: false, reason: 'not_found', pilot };
  const idx = list.findIndex((tf) => tf.id === taskForceId);
  if (idx === -1) return { ok: false, reason: 'not_found', pilot };
  const updated: TaskForce = { ...list[idx], name: cleanName };
  const nextList = list.map((tf, i) => (i === idx ? updated : tf));
  return {
    ok: true,
    pilot: { ...pilot, taskForces: nextList },
    taskForce: updated,
  };
}

// ---------------------------------------------------------------------------
// ITEM 5 — recallTaskForce
// ---------------------------------------------------------------------------

/**
 * CMDR-1g ITEM 5: Ends a task force, removes it from `pilot.taskForces`,
 * returns whole member fleets to the station they came from, and recalls
 * detached parts so they return and merge into their source fleets.
 */
export function recallTaskForce(
  pilot: PilotAccount,
  taskForceId: string,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
    reason?: 'recall' | 'expired' | 'empty';
  }
): RecallTaskForceResult {
  const list = pilot.taskForces;
  if (!Array.isArray(list)) return { ok: false, reason: 'not_found', pilot };
  const tf = list.find((g) => g.id === taskForceId);
  if (!tf) return { ok: false, reason: 'not_found', pilot };

  const safeDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const effectiveAdmin: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally');

  const remainingTfs = list.filter((g) => g.id !== taskForceId);
  let workingPilot: PilotAccount = {
    ...pilot,
    ...(remainingTfs.length > 0 ? { taskForces: remainingTfs } : {}),
  };
  if (remainingTfs.length === 0) {
    const { taskForces: _removed, ...restPilot } = workingPilot;
    workingPilot = restPilot;
  }

  // Clear taskForceId on every ally fleet belonging to this task force
  if (workingPilot.fleets) {
    workingPilot = {
      ...workingPilot,
      fleets: {
        ...workingPilot.fleets,
        ally: workingPilot.fleets.ally.map((f) => {
          if (f.taskForceId !== taskForceId) return f;
          const { taskForceId: _cleared, ...rest } = f;
          return rest;
        }),
      },
    };
  }

  const isMissionTf = tf.mission === 'border' || tf.mission === 'trade';
  const waitPriority = fleetsCfg.commander?.orderPriority?.wait ?? 4;

  for (const fid of tf.memberFleetIds) {
    const fleet = workingPilot.fleets?.ally.find((f) => f.id === fid);
    if (!fleet) continue;

    if (fleet.detachedFrom) {
      const rec = recallDetachment(workingPilot, fleet.id, safeDay, effectiveAdmin);
      workingPilot = rec.pilot;
      continue;
    }

    if (isMissionTf) {
      // CMDR-AUTO-2 ITEM 3: Mission TF members return to smart auto when days run out or recalled.
      if (fleet.status === 'moving' || fleet.status === 'joining') {
        workingPilot = clearFleetCurrentJobForNow(workingPilot, fleet.id);
      }
      const refreshed = workingPilot.fleets?.ally.find((f) => f.id === fid);
      if (!refreshed || refreshed.status === 'in_battle') continue;
      workingPilot = {
        ...workingPilot,
        fleets: workingPilot.fleets
          ? {
              ...workingPilot.fleets,
              ally: workingPilot.fleets.ally.map((f) => {
                if (f.id !== refreshed.id) return f;
                const { orderedBy: _ob, smartAuto: _sa, ...restF } = f;
                return {
                  ...restF,
                  status: f.locationId === capitalId ? 'capital' : 'at_base',
                  role: 'reserve',
                  selfFight: {
                    mode: 'smart',
                  },
                  currentOrder: {
                    kind: 'wait',
                    priority: waitPriority,
                    day: safeDay,
                  },
                };
              }),
            }
          : workingPilot.fleets,
      };
      continue;
    }

    // Whole fleet (classic task force): return to original station
    const origin = tf.originByFleetId?.[fleet.id];
    const originSector =
      origin?.sectorId && getSectorFaction(workingPilot, origin.sectorId) === 'allied'
        ? origin.sectorId
        : capitalId;

    if (fleet.status === 'moving' || fleet.status === 'joining') {
      workingPilot = clearFleetCurrentJobForNow(workingPilot, fleet.id);
    }

    const refreshed = workingPilot.fleets?.ally.find((f) => f.id === fid);
    if (!refreshed || refreshed.status === 'in_battle') continue;

    if (origin?.status === 'escort') {
      const joinRes = joinEscort(
        workingPilot,
        [refreshed.id],
        safeDay,
        effectiveAdmin,
        { bypassPriorityCheck: true }
      );
      if (joinRes.ok) {
        workingPilot = joinRes.pilot;
      }
      continue;
    }

    if (!originSector) continue;
    const targetRole: FleetRole = origin?.role ?? 'reserve';
    if (refreshed.locationId === originSector) {
      workingPilot = {
        ...workingPilot,
        fleets: workingPilot.fleets
          ? {
              ...workingPilot.fleets,
              ally: workingPilot.fleets.ally.map((f) =>
                f.id === refreshed.id
                  ? {
                      ...f,
                      status: originSector === capitalId ? 'capital' : 'at_base',
                      role: targetRole,
                    }
                  : f
              ),
            }
          : workingPilot.fleets,
      };
    } else {
      const moveBack = orderMove(
        workingPilot,
        refreshed.id,
        originSector,
        targetRole,
        safeDay,
        fleetsCfg,
        {
          adminConfig: effectiveAdmin,
          bypassPriorityCheck: true,
        }
      );
      if (moveBack.ok) {
        workingPilot = moveBack.pilot;
      }
    }
  }

  let releaseTextVi: string;
  let releaseTextEn: string;
  if (isMissionTf && tf.mission) {
    const mVi = getMissionLabel(tf.mission, 'vi');
    const mEn = getMissionLabel(tf.mission, 'en');
    const reasonVi = opts?.reason === 'expired' ? 'Hết thời hạn' : 'Kết thúc';
    const reasonEn = opts?.reason === 'expired' ? 'Time ended for' : 'Released';
    releaseTextVi = `${reasonVi} đội ${tf.name} (${mVi}); các hạm đội quay lại tự động thông minh`;
    releaseTextEn = `${reasonEn} team ${tf.name} (${mEn}); fleets returned to smart auto`;
  } else {
    const targetVi = getFleetSectorDisplayName(tf.targetSectorId, 'vi');
    const targetEn = getFleetSectorDisplayName(tf.targetSectorId, 'en');
    releaseTextVi = `Giải thể đội tác chiến ${tf.name} tại ${targetVi}; các hạm đội quay về vị trí cũ`;
    releaseTextEn = `Disbanded task force ${tf.name} at ${targetEn}; fleets returning to stations`;
  }
  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction: 'ally',
    fleetId: tf.memberFleetIds[0] ?? tf.id,
    kind: 'order_cmd',
    params: {
      taskForceId: tf.id,
      taskForceName: tf.name,
      targetSectorId: tf.targetSectorId,
      reason: opts?.reason ?? 'recall',
      ...(tf.mission ? { mission: tf.mission } : {}),
    },
    textVi: releaseTextVi,
    textEn: releaseTextEn,
  };
  workingPilot = {
    ...workingPilot,
    fleetLog: appendFleetLog(
      workingPilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  return { ok: true, pilot: workingPilot };
}

// ---------------------------------------------------------------------------
// ITEM 3 / 4 / 5 — Daily Tick Hook
// ---------------------------------------------------------------------------

function resolveFallbackTaskForceLeaderId(
  pilot: PilotAccount,
  memberFleetIds: readonly string[],
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const candidates: TaskForceLeaderCandidate[] = [];
  const seen = new Set<string>();
  const addCandidate = (
    f: Fleet,
    admId: string | null | undefined,
    seatRank: FleetRank,
    requireSecretary = false
  ) => {
    if (!admId || seen.has(admId)) return;
    if (isFleetLeaderInTransit(f, admId, currentDay)) return;
    const secPrio = getLeaderSecretaryPriority(pilot, admId, adminConfig);
    if (requireSecretary && secPrio <= 0) return;
    const adm = resolveAdmiralById(pilot, admId, admCfg);
    if (!adm) return;
    seen.add(adm.id);
    candidates.push({
      admiralId: adm.id,
      name: adm.name,
      fleetId: f.id,
      fleetName: f.name,
      role: seatRank === 'captain' && !f.detachedFrom ? 'captain' : 'detachment_leader',
      tier: adm.tier,
      scale: adm.scale,
      seatRank,
      secretaryPriority: secPrio,
    });
  };
  for (const fid of memberFleetIds) {
    const f = pilot.fleets?.ally.find((fl) => fl.id === fid);
    if (!f) continue;
    const capSeat: FleetRank = f.detachedFrom
      ? f.detachedFrom.leaderRank === 'vice'
        ? 'vice'
        : 'officer'
      : 'captain';
    addCandidate(f, f.admiralId, capSeat, false);
    for (const vId of f.command?.vices ?? []) addCandidate(f, vId, 'vice', true);
    for (const oId of f.command?.officers ?? []) addCandidate(f, oId, 'officer', true);
  }
  return pickBestLeaderCandidate(candidates)?.admiralId ?? null;
}

/**
 * CMDR-1g Daily tick (registered into `fleets.ts` `tickFleetsForDayWithEvents`):
 * 1. Launches queued `pendingMembers` once their source fleet's current job finishes.
 * 2. Removes lost/deleted/0-GEAR members; promotes next best leader if leader is gone.
 * 3. Transitions `'gathering'` -> `'active'` once all members have arrived (or with the rest after losses).
 * 4. Disbands task forces with no members left or whose `days` duration has elapsed.
 */
export function tickTaskForcesForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  if (!Array.isArray(pilot.taskForces) || pilot.taskForces.length === 0) {
    return pilot;
  }
  const safeDay = Math.max(0, Math.floor(currentDay));
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const effectiveAdmin: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';

  let curPilot = pilot;
  const tfIds = pilot.taskForces.map((tf) => tf.id);

  for (const tfId of tfIds) {
    const tf = curPilot.taskForces?.find((g) => g.id === tfId);
    if (!tf) continue;

    let nextMemberIds = [...tf.memberFleetIds];
    const nextOrigins: Record<string, TaskForceOriginRecord> = {
      ...(tf.originByFleetId ?? {}),
    };
    const stillPending: TaskForcePendingMember[] = [];

    // 1) Launch ready pending members (whenBusy === 'after')
    for (const pm of tf.pendingMembers ?? []) {
      const src = curPilot.fleets?.ally.find((f) => f.id === pm.sourceFleetId);
      if (!src || Math.max(0, Math.floor(src.pool.ready)) <= 0) {
        continue; // source lost or empty -> drop pending member
      }
      const busy = getFleetBusyState(curPilot, src, tf.targetSectorId, safeDay);
      if (busy.busy) {
        stillPending.push(pm);
        continue;
      }

      const ready = Math.max(0, Math.floor(src.pool.ready));
      const count = Math.min(ready, Math.max(1, Math.floor(pm.gear)));
      const whole = pm.wholeFleet || count >= ready;

      if (whole) {
        const originStatus: 'capital' | 'at_base' | 'escort' =
          src.status === 'escort'
            ? 'escort'
            : src.locationId === capitalId
              ? 'capital'
              : 'at_base';
        nextOrigins[src.id] = {
          sectorId: getEffectiveStartSector(curPilot, src, effectiveAdmin),
          status: originStatus,
          role: src.role,
        };
        if (!tf.targetSectorId && tf.mission) {
          if (src.status === 'escort') {
            const stationTarget =
              nextOrigins[src.id].sectorId &&
              getSectorFaction(curPilot, nextOrigins[src.id].sectorId) === 'allied'
                ? nextOrigins[src.id].sectorId
                : capitalId;
            const leaveRes = leaveEscort(
              curPilot,
              src.id,
              stationTarget,
              tf.role,
              safeDay,
              effectiveAdmin,
              { bypassPriorityCheck: true }
            );
            if (!leaveRes.ok) continue;
            curPilot = leaveRes.pilot;
          }
        } else if (src.status === 'escort') {
          const leaveRes = leaveEscort(
            curPilot,
            src.id,
            tf.targetSectorId,
            tf.role,
            safeDay,
            effectiveAdmin,
            { bypassPriorityCheck: true }
          );
          if (!leaveRes.ok) continue;
          curPilot = leaveRes.pilot;
        } else if (src.locationId !== tf.targetSectorId) {
          const moveRes = orderMove(
            curPilot,
            src.id,
            tf.targetSectorId,
            tf.role,
            safeDay,
            fleetsCfg,
            { adminConfig: effectiveAdmin, bypassPriorityCheck: true }
          );
          if (!moveRes.ok) continue;
          curPilot = moveRes.pilot;
        }
        curPilot = {
          ...curPilot,
          fleets: curPilot.fleets
            ? {
                ...curPilot.fleets,
                ally: curPilot.fleets.ally.map((f) =>
                  f.id === src.id ? { ...f, taskForceId: tf.id } : f
                ),
              }
            : curPilot.fleets,
        };
        if (!nextMemberIds.includes(src.id)) {
          nextMemberIds.push(src.id);
        }
      } else {
        const preferredOk =
          pm.leaderId &&
          !isFleetLeaderInTransit(src, pm.leaderId, safeDay) &&
          (src.command?.vices.includes(pm.leaderId) ||
            src.command?.officers.includes(pm.leaderId) ||
            src.command?.reserve.includes(pm.leaderId));
        const leaderId = preferredOk
          ? pm.leaderId!
          : (pickBestFreeDetachmentLeader(curPilot, src, safeDay, effectiveAdmin)
              ?.admiralId ?? null);
        const detRes = createDetachment(
          curPilot,
          src.id,
          count,
          tf.targetSectorId || src.locationId,
          tf.role,
          null,
          leaderId,
          undefined,
          { currentDay: safeDay, adminConfig: effectiveAdmin }
        );
        if (detRes.ok && detRes.detachment) {
          curPilot = {
            ...detRes.pilot,
            fleets: detRes.pilot.fleets
              ? {
                  ...detRes.pilot.fleets,
                  ally: detRes.pilot.fleets.ally.map((f) =>
                    f.id === detRes.detachment!.id
                      ? { ...f, taskForceId: tf.id }
                      : f
                  ),
                }
              : detRes.pilot.fleets,
          };
          nextMemberIds.push(detRes.detachment.id);
        }
      }
    }

    // 2) Prune lost / deleted / 0-total-GEAR / detached-out members
    nextMemberIds = nextMemberIds.filter((fid) => {
      const f = curPilot.fleets?.ally.find((fl) => fl.id === fid);
      if (!f || f.taskForceId !== tf.id) return false;
      const totalGear =
        Math.max(0, Math.floor(f.pool.ready)) +
        (f.pool.damagedUntil?.length ?? 0) +
        (f.pool.restUntil?.length ?? 0);
      return totalGear > 0;
    });

    // 3) No members and no pending members left -> remove group
    if (nextMemberIds.length === 0 && stillPending.length === 0) {
      curPilot = recallTaskForce(curPilot, tf.id, {
        currentDay: safeDay,
        adminConfig: effectiveAdmin,
        reason: 'empty',
      }).pilot;
      continue;
    }

    // 4) Leader check & fallback if leader is gone
    let nextLeaderId = tf.leaderId;
    const leaderStillInMembers =
      nextLeaderId !== null &&
      nextMemberIds.some((fid) => {
        const f = curPilot.fleets?.ally.find((fl) => fl.id === fid);
        return (
          f &&
          f.admiralId === nextLeaderId &&
          !isFleetLeaderInTransit(f, nextLeaderId, safeDay)
        );
      });
    const leaderInPending =
      nextLeaderId !== null &&
      stillPending.some((pm) => {
        if (pm.leaderId === nextLeaderId) return true;
        const src = curPilot.fleets?.ally.find((fl) => fl.id === pm.sourceFleetId);
        return pm.wholeFleet && src?.admiralId === nextLeaderId;
      });
    if (!leaderStillInMembers && !leaderInPending) {
      nextLeaderId = resolveFallbackTaskForceLeaderId(
        curPilot,
        nextMemberIds,
        safeDay,
        effectiveAdmin
      );
    }

    // 5) Gathering -> Active check
    let nextStatus = tf.status;
    let nextActiveDay = tf.activeDay;
    if (
      nextStatus === 'gathering' &&
      stillPending.length === 0 &&
      nextMemberIds.length > 0 &&
      ((!tf.targetSectorId && tf.mission) ||
        nextMemberIds.every((fid) =>
          isMemberArrivedAtTarget(curPilot, fid, tf.targetSectorId)
        ))
    ) {
      nextStatus = 'active';
      nextActiveDay = safeDay;
    }

    const updatedTf: TaskForce = {
      ...tf,
      leaderId: nextLeaderId,
      memberFleetIds: nextMemberIds,
      status: nextStatus,
      ...(nextActiveDay !== undefined ? { activeDay: nextActiveDay } : {}),
      ...(Object.keys(nextOrigins).length > 0
        ? { originByFleetId: nextOrigins }
        : {}),
      ...(stillPending.length > 0 ? { pendingMembers: stillPending } : {}),
    };
    if (stillPending.length === 0) {
      delete updatedTf.pendingMembers;
    }

    curPilot = {
      ...curPilot,
      taskForces: (curPilot.taskForces ?? []).map((g) =>
        g.id === tf.id ? updatedTf : g
      ),
    };

    // 6) Duration expiry (ITEM 3: finish battle first if any member is in battle)
    if (
      updatedTf.days !== null &&
      updatedTf.status === 'active' &&
      safeDay >= (updatedTf.activeDay ?? updatedTf.createdDay) + updatedTf.days
    ) {
      const anyInBattle = updatedTf.memberFleetIds.some((fid) => {
        const f = curPilot.fleets?.ally.find((fl) => fl.id === fid);
        if (!f) return false;
        if (f.status === 'in_battle') return true;
        return (curPilot.autoRuns ?? []).some(
          (r) => r.selfFleetId === f.id && r.round < r.rounds
        );
      });
      if (!anyInBattle) {
        curPilot = recallTaskForce(curPilot, updatedTf.id, {
          currentDay: safeDay,
          adminConfig: effectiveAdmin,
          reason: 'expired',
        }).pilot;
      }
    }
  }

  return curPilot;
}

// ---------------------------------------------------------------------------
// ITEM 6 — UI Read Views
// ---------------------------------------------------------------------------

/**
 * CMDR-1g ITEM 6: Read-only preview for building a task force before confirmation.
 */
export function previewTaskForce(
  pilot: PilotAccount,
  input: CreateTaskForceInput,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
  }
): TaskForcePreviewResult {
  const safeDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const check = validateTaskForceMembers(
    pilot,
    input,
    safeDay,
    opts?.adminConfig
  );

  let groupArriveDays: number | null = null;
  let groupArriveHours: number | null = null;
  let groupSavedHours = 0;
  if (check.memberPreviews.length > 0 && check.memberPreviews.every((m) => m.ok)) {
    if (check.memberPreviews.some((m) => m.arriveDays === null)) {
      groupArriveDays = null;
      groupArriveHours = null;
    } else {
      groupArriveDays = check.memberPreviews.reduce(
        (max, m) => Math.max(max, m.arriveDays ?? 0),
        0
      );
      if (check.highestSecretary) {
        let maxHours = 0;
        let maxSaved = 0;
        for (const m of check.memberPreviews) {
          const h =
            typeof m.travelHours === 'number'
              ? m.travelHours
              : (m.arriveDays ?? 0) * 24;
          if (h > maxHours) {
            maxHours = h;
            maxSaved = m.savedHours ?? 0;
          } else if (h === maxHours && (m.savedHours ?? 0) > maxSaved) {
            maxSaved = m.savedHours ?? 0;
          }
        }
        if (maxSaved > 0) {
          groupArriveHours = maxHours;
          groupSavedHours = maxSaved;
        }
      }
    }
  }

  return {
    ok: check.ok,
    ...(check.firstReason ? { reason: check.firstReason } : {}),
    ...(check.firstFleetId ? { fleetId: check.firstFleetId } : {}),
    members: check.memberPreviews,
    groupArriveDays,
    defaultName: check.defaultName,
    leaderCandidates: check.leaderCandidates,
    ...(groupArriveHours !== null ? { groupArriveHours } : {}),
    ...(groupSavedHours > 0 ? { groupSavedHours } : {}),
    ...(check.highestSecretary ? { secretaryLevel: check.highestSecretary } : {}),
  };
}

function sumBaseReadyGear(
  pilot: PilotAccount,
  sectorId: string
): number {
  const life = pilot.baseStates?.[sectorId]?.life;
  if (!life) return 0;
  return (
    Math.max(0, Math.floor(life.garrison?.ready ?? 0)) +
    Math.max(0, Math.floor(life.support?.ready ?? 0)) +
    Math.max(0, Math.floor(life.localSquad?.ready ?? 0)) +
    Math.max(0, Math.floor(life.patrolSquad?.ready ?? 0))
  );
}

/**
 * CMDR-1g ITEM 6: Base dispatch summary for the Task Force UI.
 * Respects enemy intel, open `cmdr_help` inbox requests, raid countdowns, and siege HP/shield.
 */
export function getBaseDispatchStatus(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): BaseDispatchStatus {
  const cleanSector = typeof sectorId === 'string' ? sectorId.trim() : '';
  const safeDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const bs = pilot.baseStates?.[cleanSector];
  const node = getMapNodeById(cleanSector);
  const baseType: BaseType = node?.baseType ?? 'outpost';
  const sectorFaction = getSectorFaction(pilot, cleanSector);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);

  // Siege percentages
  const siege = getBaseSiege(bs, baseType, adminConfig?.baseSiege, lifeCfg);
  const { shieldPct, hpPct } = getSiegePct(siege);

  // Open cmdr_help request for this base
  const openHelp = (pilot.nationInbox?.items ?? []).find(
    (it) =>
      it.kind === 'cmdr_help' &&
      it.status === 'open' &&
      it.sectorId === cleanSector
  );
  const requestedGearRaw =
    openHelp && typeof openHelp.amount === 'number' && Number.isFinite(openHelp.amount) && openHelp.amount > 0
      ? Math.floor(openHelp.amount)
      : openHelp &&
          typeof (openHelp.payload as Record<string, unknown> | undefined)?.gear ===
            'number' &&
          Number.isFinite((openHelp.payload as Record<string, number>).gear) &&
          (openHelp.payload as Record<string, number>).gear > 0
        ? Math.floor((openHelp.payload as Record<string, number>).gear)
        : null;
  const requestedGear = requestedGearRaw !== null ? requestedGearRaw : null;

  // Active pirate incident at this base
  const activePirate = (pilot.pirateIncidents ?? []).find(
    (inc) => inc && inc.nodeId === cleanSector
  );

  // Status kind priority: attack -> pirate -> request -> normal
  const isUnderAttack = bs?.underAttack === true;
  const kind: BaseDispatchStatusKind = isUnderAttack
    ? 'attack'
    : activePirate
      ? 'pirate'
      : openHelp
        ? 'request'
        : 'normal';

  // Raid countdown (only when a raid countdown exists)
  const deadlineDays: number | null =
    isUnderAttack &&
    typeof bs?.raidDeadlineDay === 'number' &&
    Number.isFinite(bs.raidDeadlineDay)
      ? Math.max(0, Math.floor(bs.raidDeadlineDay) - safeDay)
      : null;

  // Own GEAR at this sector (base pools + eligible ally fleets there)
  let ownGear = 0;
  if (sectorFaction === 'allied') {
    ownGear += sumBaseReadyGear(pilot, cleanSector);
    const allyFleetsHere = getEligibleFleetsForSector(
      pilot,
      'ally',
      cleanSector,
      adminConfig?.fleets
    );
    for (const f of allyFleetsHere) {
      ownGear += Math.max(0, Math.floor(f.pool.ready));
    }
  }

  // Estimated enemy GEAR (respecting intel)
  let enemyGear: number | null = null;
  if (sectorFaction !== 'allied') {
    const intelLvl = getEnemyIntelLevel(pilot, cleanSector);
    if (canSeeIntel('baseGarrison', intelLvl, adminConfig)) {
      let est = sumBaseReadyGear(pilot, cleanSector);
      const enemyFleetsHere = getEligibleFleetsForSector(
        pilot,
        'enemy',
        cleanSector,
        adminConfig?.fleets
      );
      for (const f of enemyFleetsHere) {
        est += Math.max(0, Math.floor(f.pool.ready));
      }
      enemyGear = est;
    }
  } else if (isUnderAttack) {
    const intelLvl = getBattleEnemyIntel(pilot, cleanSector, 'defend');
    if (canSeeIntel('baseGarrison', intelLvl, adminConfig)) {
      const srcId = bs?.attackFromSectorId;
      if (srcId) {
        let est = sumBaseReadyGear(pilot, srcId);
        const enemyFleetsAtSrc = getEligibleFleetsForSector(
          pilot,
          'enemy',
          srcId,
          adminConfig?.fleets
        );
        for (const f of enemyFleetsAtSrc) {
          est += Math.max(0, Math.floor(f.pool.ready));
        }
        enemyGear = est;
      } else {
        const helpEnemy = (openHelp?.payload as Record<string, unknown> | undefined)
          ?.enemyCount;
        if (typeof helpEnemy === 'number' && Number.isFinite(helpEnemy) && helpEnemy > 0) {
          enemyGear = Math.floor(helpEnemy);
        }
      }
    }
  } else if (activePirate) {
    enemyGear = Math.max(1, Math.floor(activePirate.size || 4));
  } else if (openHelp) {
    const helpEnemy = (openHelp.payload as Record<string, unknown> | undefined)
      ?.enemyCount;
    if (typeof helpEnemy === 'number' && Number.isFinite(helpEnemy) && helpEnemy > 0) {
      enemyGear = Math.floor(helpEnemy);
    }
  }

  const suggestedGear: number | null =
    enemyGear !== null ? Math.max(0, enemyGear - ownGear) : null;

  return {
    kind,
    requestedGear,
    suggestedGear,
    enemyGear,
    ownGear,
    deadlineDays,
    shieldPct,
    hpPct,
  };
}

/**
 * CMDR-AUTO-2 ITEM 4: Returns true when any active or gathering task force is already
 * assigned to `sectorId` (either as `targetSectorId` or inside `assignedBases`).
 */
export function hasTaskForceAssignedToSector(
  pilot: PilotAccount,
  sectorId: string
): boolean {
  const clean = typeof sectorId === 'string' ? sectorId.trim() : '';
  if (!clean) return false;
  for (const tf of pilot.taskForces ?? []) {
    if (tf.targetSectorId === clean) return true;
    if (tf.assignedBases?.includes(clean)) return true;
  }
  return false;
}

/**
 * CMDR-AUTO-2 ITEM 5: Read-only UI view of a single task force including mission,
 * assignment list, per-member current place, days left, and assignedBy.
 */
export function getTaskForceView(
  pilot: PilotAccount,
  taskForceId: string,
  adminConfig?: Partial<AdminConfig> | null
): TaskForceView | null {
  const tf = (pilot.taskForces ?? []).find((g) => g.id === taskForceId);
  if (!tf) return null;
  const safeDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const leaderName = tf.leaderId
    ? (resolveAdmiralById(pilot, tf.leaderId, admCfg)?.name ?? null)
    : null;

  const members: TaskForceMemberView[] = [];
  let totalGear = 0;
  for (const fid of tf.memberFleetIds) {
    const f = pilot.fleets?.ally.find((fl) => fl.id === fid);
    if (!f) continue;
    const readyGear = Math.max(0, Math.floor(f.pool.ready));
    const fleetTotal =
      readyGear +
      (f.pool.damagedUntil?.length ?? 0) +
      (f.pool.restUntil?.length ?? 0);
    totalGear += fleetTotal;
    members.push({
      fleetId: f.id,
      name: f.name,
      currentSectorId: f.locationId,
      targetSectorId: f.status === 'moving' ? (f.targetId ?? null) : null,
      status: f.status,
      readyGear,
      totalGear: fleetTotal,
    });
  }

  const assignedBases = tf.assignedBases ? [...tf.assignedBases] : [];
  const assignedRoutes = tf.assignedRoutes
    ? tf.assignedRoutes.map((r) => ({ a: r.a, b: r.b }))
    : [];
  const list: string[] =
    tf.mission === 'border'
      ? [...assignedBases]
      : tf.mission === 'trade'
        ? assignedRoutes.map((r) => `${r.a}->${r.b}`)
        : tf.targetSectorId
          ? [tf.targetSectorId]
          : [];
  const daysLeft: number | null =
    tf.days === null
      ? null
      : Math.max(0, (tf.activeDay ?? tf.createdDay) + tf.days - safeDay);

  return {
    id: tf.id,
    name: tf.name,
    status: tf.status,
    role: tf.role,
    targetSectorId: tf.targetSectorId,
    mission: tf.mission ?? null,
    list,
    assignedBases,
    assignedRoutes,
    assignedBy: tf.assignedBy ?? 'commander',
    days: tf.days,
    daysLeft,
    leaderId: tf.leaderId,
    leaderName,
    totalGear,
    members,
  };
}

/**
 * CMDR-AUTO-2 ITEM 5: Read-only UI list of all active/gathering task forces.
 */
export function getTaskForcesView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): TaskForceView[] {
  const out: TaskForceView[] = [];
  for (const tf of pilot.taskForces ?? []) {
    const v = getTaskForceView(pilot, tf.id, adminConfig);
    if (v) out.push(v);
  }
  return out;
}

// Register task-force daily tick into fleets.ts without circular imports
registerTaskForceDailyTickHook(tickTaskForcesForDay);
