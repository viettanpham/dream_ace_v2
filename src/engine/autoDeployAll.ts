import { getMapNodes } from '../data/maps';
import type { AdminConfig, AutoDeployOrder, PilotAccount } from '../types/game';
import {
  sanitizeAutoMissionsConfig,
  startAutoMissionRun,
  type AutoMissionRef,
} from './autoMissions';
import { getBattleOptions, getSectorFaction } from './frontline';
import { isPirateIncidentId } from './pirates';

export type AutoDeployKind = AutoMissionRef['kind'];

export interface AutoDeployEntry {
  ref: AutoMissionRef;
  /** World day on which the job runs out (Infinity: it does not). */
  expiresDay: number;
}

export interface AutoDeployAllResult {
  pilot: PilotAccount;
  started: number;
  /** Bases that sent at least one group. */
  bases: number;
  /** Jobs left alone because the base and its fleets had no ready GEAR. */
  noGear: number;
  /** Jobs refused for any other reason. */
  failed: number;
  /** Jobs held back by the limit on jobs or GEAR. */
  limited: number;
  /** GEAR sent out. */
  gear: number;
}

/** Most jobs and GEAR for one call; null = no limit. */
export interface AutoDeployLimit {
  jobs: number | null;
  gear: number | null;
}

const WORLD_MONTH_DAYS = 30;

/** Every job the allied bases could start by themselves right now, most urgent first. */
export function listAutoDeployEntries(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): AutoDeployEntry[] {
  if (!sanitizeAutoMissionsConfig(adminConfig?.autoMissions).switchOn) return [];
  const day = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const month = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const running = (pilot.autoRuns ?? []).filter((r) => r.round < r.rounds);
  const busySources = new Set((pilot.autoRuns ?? []).map((r) => r.sourceId));
  const entries: AutoDeployEntry[] = [];

  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    const life = pilot.baseStates?.[node.id]?.life;
    if (!life) continue;
    for (const opt of getBattleOptions(pilot, node.id, adminConfig as AdminConfig)) {
      if (!opt.allowed) continue;
      if (opt.kind === 'patrol') {
        const onPatrol = running.some(
          (r) => r.sectorId === node.id && r.kind === 'patrol' && !r.sourceId
        );
        if (onPatrol) continue;
        entries.push({
          ref: { kind: 'patrol', sectorId: node.id },
          expiresDay: Infinity,
        });
      } else if (opt.sourceId && busySources.has(opt.sourceId)) {
        continue;
      } else if (opt.kind === 'event' && isPirateIncidentId(opt.sourceId)) {
        const incident = pilot.pirateIncidents?.find((p) => p.id === opt.sourceId);
        entries.push({
          ref: {
            kind: 'pirate',
            sectorId: node.id,
            sourceId: opt.sourceId,
            ...(opt.sizeOverride !== undefined ? { sizeOverride: opt.sizeOverride } : {}),
          },
          expiresDay: incident
            ? day + Math.max(0, incident.expiresMonth - month) * WORLD_MONTH_DAYS
            : Infinity,
        });
      } else if (opt.kind === 'mission' && opt.sourceId) {
        const mission = life.missions?.find((m) => m.id === opt.sourceId);
        // Scouting is not a fight: the base handles it in its own screen
        if (!mission || mission.kind === 'trinh_sat') continue;
        entries.push({
          ref: { kind: 'mission', sectorId: node.id, sourceId: opt.sourceId },
          expiresDay: mission.expiresDay,
        });
      }
    }
  }
  return entries.sort((a, b) => a.expiresDay - b.expiresDay);
}

/** Starts the jobs of the chosen kinds at every allied base, as if each button was pressed. */
export function autoDeployAll(
  pilot: PilotAccount,
  kinds: readonly AutoDeployKind[],
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  limit: AutoDeployLimit = { jobs: null, gear: null }
): AutoDeployAllResult {
  const result: AutoDeployAllResult = {
    pilot, started: 0, bases: 0, noGear: 0, failed: 0, limited: 0, gear: 0,
  };
  const maxJobs = limit.jobs ?? Infinity;
  const maxGear = limit.gear ?? Infinity;
  const senders = new Set<string>();
  const emptyBases = new Set<string>();
  for (const { ref } of listAutoDeployEntries(pilot, adminConfig)) {
    if (!kinds.includes(ref.kind)) continue;
    if (result.started >= maxJobs || result.gear >= maxGear) {
      result.limited += 1;
      continue;
    }
    if (emptyBases.has(ref.sectorId)) {
      result.noGear += 1;
      continue;
    }
    const run = startAutoMissionRun(result.pilot, ref, adminConfig, rng);
    if (run.ok) {
      const before = new Set((result.pilot.autoRuns ?? []).map((r) => r.id));
      const sent = (run.pilot.autoRuns ?? [])
        .filter((r) => !before.has(r.id))
        .reduce((sum, r) => sum + r.ourStart, 0);
      if (result.gear + sent > maxGear) {
        result.limited += 1;
        continue;
      }
      result.gear += sent;
      result.pilot = run.pilot;
      result.started += 1;
      senders.add(ref.sectorId);
    } else if (run.reason === 'no_ready_gear') {
      result.noGear += 1;
      emptyBases.add(ref.sectorId);
    } else {
      result.failed += 1;
    }
  }
  result.bases = senders.size;
  return result;
}

const cleanLimit = (n: number | null) => (n !== null && n >= 1 ? Math.floor(n) : null);

/** Starts a deployment that repeats every world day, and does its first round at once. */
export function startAutoDeployOrder(
  pilot: PilotAccount,
  kinds: readonly AutoDeployKind[],
  limit: AutoDeployLimit,
  adminConfig?: Partial<AdminConfig> | null,
  rng?: () => number
): AutoDeployAllResult {
  const quota = (n: number | null) => {
    const total = cleanLimit(n);
    return total === null ? null : { total, left: total };
  };
  const order = { kinds: [...kinds], jobs: quota(limit.jobs), gear: quota(limit.gear) };
  return runAutoDeployOrder({ ...pilot, autoDeployOrder: order }, adminConfig, rng);
}

/** One round of the running order. The order ends when a limit is used up. */
export function runAutoDeployOrder(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  rng?: () => number
): AutoDeployAllResult {
  const order = pilot.autoDeployOrder;
  const res = autoDeployAll(pilot, order?.kinds ?? [], adminConfig, rng, {
    jobs: order?.jobs?.left ?? null,
    gear: order?.gear?.left ?? null,
  });
  if (!order) return res;
  const take = (q: AutoDeployOrder['jobs'], n: number) => q && { ...q, left: q.left - n };
  const next = { ...order, jobs: take(order.jobs, res.started), gear: take(order.gear, res.gear) };
  // What is left of the GEAR limit may be too little for any job: that ends the order too
  const done = res.limited > 0 || next.jobs?.left === 0 || next.gear?.left === 0;
  const { autoDeployOrder: _old, ...rest } = res.pilot;
  return { ...res, pilot: done ? rest : { ...rest, autoDeployOrder: next } };
}

/** Save files: drops an order that is not complete. */
export function sanitizeAutoDeployOrder(raw: unknown): AutoDeployOrder | undefined {
  const r = raw as Partial<AutoDeployOrder> | undefined;
  const kinds = (['mission', 'pirate', 'patrol'] as const).filter((k) => r?.kinds?.includes?.(k));
  if (!r || kinds.length === 0) return undefined;
  const quota = (q: AutoDeployOrder['jobs'] | undefined) => {
    const total = cleanLimit(Number(q?.total ?? 0) || 0);
    const left = cleanLimit(Number(q?.left ?? 0) || 0);
    return total && left ? { total, left: Math.min(total, left) } : null;
  };
  return { kinds, jobs: quota(r.jobs), gear: quota(r.gear) };
}
