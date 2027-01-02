import { getMapNodes } from '../data/maps';
import type { AdminConfig, PilotAccount } from '../types/game';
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
  rng: () => number = Math.random
): AutoDeployAllResult {
  const result: AutoDeployAllResult = { pilot, started: 0, bases: 0, noGear: 0, failed: 0 };
  const senders = new Set<string>();
  const emptyBases = new Set<string>();
  for (const { ref } of listAutoDeployEntries(pilot, adminConfig)) {
    if (!kinds.includes(ref.kind)) continue;
    if (emptyBases.has(ref.sectorId)) {
      result.noGear += 1;
      continue;
    }
    const run = startAutoMissionRun(result.pilot, ref, adminConfig, rng);
    if (run.ok) {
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
