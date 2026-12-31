import { describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem, NationInboxKind } from '../../types/game';
import { sanitizeAdmiralsConfig } from '../admirals';
import { sanitizeAutoMissionsConfig } from '../autoMissions';
import { sanitizeBaseBuffsConfig } from '../baseBuffs';
import { sanitizeBaseCaptureConfig } from '../baseCapture';
import { sanitizeBaseLifeConfig } from '../baseLifeConfig';
import { sanitizeBaseReinforceConfig } from '../baseReinforce';
import { sanitizeBaseSiegeConfig } from '../baseSiege';
import { sanitizeBaseTypesConfig } from '../baseTypes';
import { sanitizeCivilForceConfig } from '../civilForce';
import { sanitizeEventSystemConfig } from '../events';
import {
  isCommanderFleet,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../fleets';
import {
  closeCmdrHelpInboxAsApproved,
  hasValidCmdrHelpFleet,
} from '../fleetSupport';
import { sanitizeForceCommitConfig } from '../forceCommit';
import {
  createDefaultAdminConfig,
  sanitizeWorldTimeConfig,
} from '../migration';
import { sanitizeNationConfig } from '../nationConfig';
import { sanitizeSecretariesConfig } from '../secretaries';
import { getDerivedSecondsPerDay } from '../worldClock';
import {
  adjustCatchUpStepDays,
  estimateMissedWorldDays,
} from '../worldCatchUp';
import { sanitizeWorldFxConfig } from '../worldFx';

const ALL_NATION_INBOX_KINDS: readonly NationInboxKind[] = [
  'subsidy',
  'council_policy',
  'council_op',
  'council_cmdr_share',
  'cmdr_help',
  'gear_aid',
  'base_event',
  'nation_event',
  'reinforce_request',
];

function setupClockCampaign(opts?: {
  worldDay?: number;
  lastTickAt?: number;
  nextMonthAtDay?: number;
  maxCatchUpDays?: number;
  maxMonthsPerTick?: number;
  monthSeconds?: number;
  daysPerMonth?: number;
}) {
  useGameStore.getState().resetCampaign();
  useGameStore.getState().startCampaign('LoadFixPilot', 'striker');
  const worldDay = opts?.worldDay ?? 1;
  const lastTickAt = opts?.lastTickAt ?? 1_000_000;
  const daysPerMonth = opts?.daysPerMonth ?? 30;
  const monthSeconds = opts?.monthSeconds ?? 3000; // 100s/day -> 100_000ms/day
  const maxCatchUpDays = opts?.maxCatchUpDays ?? 90;
  const maxMonthsPerTick = opts?.maxMonthsPerTick ?? 12;

  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      worldTime: {
        ...s.adminConfig.worldTime,
        monthSeconds,
        daysPerMonth,
        maxCatchUpDays,
        maxMonthsPerTick,
        pauseInBattle: true,
        tickSeconds: 5,
        calendarV2: true,
      },
      // Disable random base-life simulation noise for deterministic day/month math checks
      baseLife: {
        ...sanitizeBaseLifeConfig(s.adminConfig.baseLife),
        switches: {
          ...sanitizeBaseLifeConfig(s.adminConfig.baseLife).switches,
          life: false,
        },
      },
    },
    pilot: {
      ...s.pilot,
      worldClock: {
        ...s.pilot.worldClock,
        speedMode: 'custom',
        secondsPerDay: monthSeconds / daysPerMonth,
        worldDay,
        lastTickAt,
        paused: false,
        nextMonthAtDay: opts?.nextMonthAtDay ?? worldDay + daysPerMonth,
      },
    },
    pendingMonthTicks: 0,
    pendingDays: 0,
    lastMonthTicks: null,
  }));

  const msPerDay =
    getDerivedSecondsPerDay(useGameStore.getState().adminConfig.worldTime) *
    1000;
  return { lastTickAt, msPerDay };
}

describe('LOAD-FIX-1 — Engine: config cache, stepped catch-up, fleetless cmdr_help, inbox kind i18n', () => {
  it('1) config sanitizers cache by raw reference, self-cache clean result, and deep-equal fresh sanitize', () => {
    const adminA = createDefaultAdminConfig();
    const adminB = createDefaultAdminConfig();

    const pairs: Array<[string, (raw: any) => unknown, any, any]> = [
      ['baseLife', sanitizeBaseLifeConfig, adminA.baseLife, adminB.baseLife],
      ['nation', sanitizeNationConfig, adminA.nation, adminB.nation],
      ['fleets', sanitizeFleetsConfig, adminA.fleets, adminB.fleets],
      [
        'commanderFleets',
        sanitizeCommanderFleetsConfig,
        adminA.fleets?.commander,
        adminB.fleets?.commander,
      ],
      ['admirals', sanitizeAdmiralsConfig, adminA.admirals, adminB.admirals],
      ['baseTypes', sanitizeBaseTypesConfig, adminA.baseTypes, adminB.baseTypes],
      [
        'eventSystem',
        sanitizeEventSystemConfig,
        adminA.eventSystem,
        adminB.eventSystem,
      ],
      [
        'forceCommit',
        sanitizeForceCommitConfig,
        adminA.forceCommit,
        adminB.forceCommit,
      ],
      ['baseSiege', sanitizeBaseSiegeConfig, adminA.baseSiege, adminB.baseSiege],
      [
        'autoMissions',
        sanitizeAutoMissionsConfig,
        adminA.autoMissions,
        adminB.autoMissions,
      ],
      ['baseBuffs', sanitizeBaseBuffsConfig, adminA.baseBuffs, adminB.baseBuffs],
      [
        'baseCapture',
        sanitizeBaseCaptureConfig,
        adminA.baseCapture,
        adminB.baseCapture,
      ],
      ['worldTime', sanitizeWorldTimeConfig, adminA.worldTime, adminB.worldTime],
      ['worldFx', sanitizeWorldFxConfig, adminA.worldFx, adminB.worldFx],
      [
        'secretaries',
        sanitizeSecretariesConfig,
        adminA.secretaries,
        adminB.secretaries,
      ],
      [
        'baseReinforce',
        sanitizeBaseReinforceConfig,
        adminA.baseReinforce,
        adminB.baseReinforce,
      ],
      [
        'civilForce',
        sanitizeCivilForceConfig,
        adminA.civilForce,
        adminB.civilForce,
      ],
    ];

    for (const [name, fn, rawA, rawB] of pairs) {
      expect(rawA, `${name} rawA exists`).toBeTruthy();
      expect(rawB, `${name} rawB exists`).toBeTruthy();
      expect(rawA).not.toBe(rawB);

      const first = fn(rawA);
      const second = fn(rawA);
      const cleanRehit = fn(first);
      const uncachedClone = fn(rawB);

      // Same raw reference returns cached object reference
      expect(second, `${name} cached hit`).toBe(first);
      // Already clean object returns itself immediately
      expect(cleanRehit, `${name} self-cached`).toBe(first);
      // Deep-equals a freshly sanitized equivalent object
      expect(first, `${name} deep-equal`).toEqual(uncachedClone);
      expect(first, `${name} distinct objects stay distinct`).not.toBe(
        uncachedClone
      );

      // Undefined / null still return fresh independent clones (never shared mutable singletons)
      const def1 = fn(undefined);
      const def2 = fn(undefined);
      expect(def1).toEqual(def2);
      expect(def1).not.toBe(def2);
    }
  });

  it('2) stepped catch-up matches single-call tickWorldClock for days, 90-day cap, month ticks, and maxMonthsPerTick', async () => {
    // Case A: 40 missed days (1 month boundary at day 31)
    const singleA = setupClockCampaign({ worldDay: 1, daysPerMonth: 30 });
    const target40 = singleA.lastTickAt + 40 * singleA.msPerDay;
    const singleResA = useGameStore.getState().tickWorldClock(target40);
    const singleDayA = useGameStore.getState().pilot.worldClock.worldDay;
    const singleNextMonthA =
      useGameStore.getState().pilot.worldClock.nextMonthAtDay;
    const singleMonthsCountA = useGameStore.getState().lastMonthTicks?.count ?? 0;

    const steppedA = setupClockCampaign({ worldDay: 1, daysPerMonth: 30 });
    const steppedResA = await useGameStore.getState().runWorldCatchUp({
      nowMs: steppedA.lastTickAt + 40 * steppedA.msPerDay,
      yieldFrame: async () => {},
    });
    expect(steppedResA.stepsRun).toBeGreaterThan(1);
    expect(steppedResA.daysCrossed).toBe(singleResA.daysCrossed);
    expect(steppedResA.monthsApplied).toBe(singleMonthsCountA);
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(
      singleDayA,
      6
    );
    expect(
      useGameStore.getState().pilot.worldClock.nextMonthAtDay
    ).toBeCloseTo(singleNextMonthA ?? 0, 6);
    expect(useGameStore.getState().lastMonthTicks?.count ?? 0).toBe(
      singleMonthsCountA
    );

    // Case B: 150 missed days capped at 90 days + maxMonthsPerTick = 2
    const singleB = setupClockCampaign({
      worldDay: 1,
      daysPerMonth: 30,
      maxCatchUpDays: 90,
      maxMonthsPerTick: 2,
    });
    const target150 = singleB.lastTickAt + 150 * singleB.msPerDay;
    const singleResB = useGameStore.getState().tickWorldClock(target150);
    const singleDayB = useGameStore.getState().pilot.worldClock.worldDay;
    const singleMonthsCountB = useGameStore.getState().lastMonthTicks?.count ?? 0;

    const steppedB = setupClockCampaign({
      worldDay: 1,
      daysPerMonth: 30,
      maxCatchUpDays: 90,
      maxMonthsPerTick: 2,
    });
    const steppedResB = await useGameStore.getState().runWorldCatchUp({
      nowMs: steppedB.lastTickAt + 150 * steppedB.msPerDay,
      yieldFrame: async () => {},
    });
    expect(singleResB.daysCrossed).toBe(90);
    expect(singleMonthsCountB).toBe(2);
    expect(steppedResB.daysCrossed).toBe(90);
    expect(steppedResB.monthsApplied).toBe(2);
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(
      singleDayB,
      6
    );
    expect(useGameStore.getState().lastMonthTicks?.count ?? 0).toBe(2);

    // Adaptive step size shrinks when a step takes > 50 ms
    expect(adjustCatchUpStepDays(3, 60)).toBe(2);
    expect(adjustCatchUpStepDays(2, 60)).toBe(1);
    expect(adjustCatchUpStepDays(3, 120)).toBe(1);
    expect(adjustCatchUpStepDays(3, 15)).toBe(3);

    // Missed <= 5 days stays single-step
    const estShort = estimateMissedWorldDays(
      useGameStore.getState().pilot.worldClock,
      useGameStore.getState().adminConfig.worldTime,
      (useGameStore.getState().pilot.worldClock.lastTickAt ?? 0) +
        5 * steppedB.msPerDay
    );
    expect(estShort.needsStepped).toBe(false);
  });

  it('3) stopping catch-up in the middle never double-counts or loses a day, and blocks concurrent runs', async () => {
    // 20 missed days; interrupt after 2 steps (6 days), then resume at the same nowMs
    const { lastTickAt, msPerDay } = setupClockCampaign({
      worldDay: 1,
      daysPerMonth: 30,
      maxCatchUpDays: 90,
    });
    const targetNowMs = lastTickAt + 20 * msPerDay;

    let frames = 0;
    let concurrentCheck: Promise<{
      skippedConcurrent: boolean;
      stepsRun: number;
    }> | null = null;
    const firstPart = await useGameStore.getState().runWorldCatchUp({
      nowMs: targetNowMs,
      yieldFrame: async () => {
        frames += 1;
        if (frames === 1) {
          // Concurrent call while running must be skipped
          concurrentCheck = useGameStore.getState().runWorldCatchUp({
            nowMs: targetNowMs,
            yieldFrame: async () => {},
          });
        }
      },
      shouldAbort: () => frames >= 2,
    });

    expect(concurrentCheck).not.toBeNull();
    const concurrentRes = await concurrentCheck!;
    expect(concurrentRes.skippedConcurrent).toBe(true);
    expect(concurrentRes.stepsRun).toBe(0);

    expect(firstPart.interrupted).toBe(true);
    expect(firstPart.daysCrossed).toBe(6);
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(7, 6);
    expect(useGameStore.getState().pilot.worldClock.lastTickAt).toBeCloseTo(
      lastTickAt + 6 * msPerDay,
      1
    );

    // Resume from saved lastTickAt to the exact same targetNowMs
    const secondPart = await useGameStore.getState().runWorldCatchUp({
      nowMs: targetNowMs,
      yieldFrame: async () => {},
    });
    expect(secondPart.interrupted).toBe(false);
    expect(firstPart.daysCrossed + secondPart.daysCrossed).toBe(20);
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(
      21,
      6
    );
    expect(useGameStore.getState().pilot.worldClock.lastTickAt).toBe(
      targetNowMs
    );

    // Also test interrupting a >90-day capped catch-up mid-way: total must stay exact 90
    const capSetup = setupClockCampaign({
      worldDay: 1,
      daysPerMonth: 30,
      maxCatchUpDays: 90,
    });
    const farFutureMs = capSetup.lastTickAt + 200 * capSetup.msPerDay;
    let capFrames = 0;
    const capPart1 = await useGameStore.getState().runWorldCatchUp({
      nowMs: farFutureMs,
      yieldFrame: async () => {
        capFrames += 1;
      },
      shouldAbort: () => capFrames >= 3,
    });
    expect(capPart1.interrupted).toBe(true);
    expect(capPart1.daysCrossed).toBe(9);

    const capPart2 = await useGameStore.getState().runWorldCatchUp({
      nowMs: farFutureMs,
      yieldFrame: async () => {},
    });
    expect(capPart1.daysCrossed + capPart2.daysCrossed).toBe(90);
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(
      91,
      6
    );
  });

  it('4) fleetless cmdr_help detection & closing as approved on task force dispatch', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('CmdrTest', 'striker');
    const pilot = useGameStore.getState().pilot;

    const emptyFleetLetter: NationInboxItem = {
      id: 'inbox-no-fleet-1',
      kind: 'cmdr_help',
      action: 'cmdr_help',
      sectorId: 'sec_aegis',
      amount: 6,
      createdDay: 5,
      deadlineDay: 15,
      status: 'open',
      councilPick: 'reject',
      risk: 'danger',
      payload: {
        sectorId: 'sec_aegis',
        purpose: 'defend',
        fleetId: '',
        fleetName: '',
        gear: 6,
        noFreeFleet: true,
      },
    };

    const ghostFleetLetter: NationInboxItem = {
      ...emptyFleetLetter,
      id: 'inbox-ghost-fleet-2',
      payload: {
        sectorId: 'sec_aegis',
        purpose: 'defend',
        fleetId: 'deleted_fleet_999',
        fleetName: 'Ghost Fleet',
        gear: 6,
      },
    };

    const existingCmdrFleet = (pilot.fleets?.ally ?? []).find((f) =>
      isCommanderFleet(f)
    );
    expect(hasValidCmdrHelpFleet(pilot, emptyFleetLetter)).toBe(false);
    expect(hasValidCmdrHelpFleet(pilot, ghostFleetLetter)).toBe(false);

    if (existingCmdrFleet) {
      const validFleetLetter: NationInboxItem = {
        ...emptyFleetLetter,
        id: 'inbox-valid-fleet-3',
        payload: {
          sectorId: 'sec_aegis',
          purpose: 'defend',
          fleetId: existingCmdrFleet.id,
          fleetName: existingCmdrFleet.name,
          gear: 3,
        },
      };
      expect(hasValidCmdrHelpFleet(pilot, validFleetLetter)).toBe(true);
    }

    // Closing the fleetless letter marks it approved by commander
    const pilotWithInbox = {
      ...pilot,
      nationInbox: {
        nextSeq: 2,
        items: [emptyFleetLetter],
      },
    };
    const closedPilot = closeCmdrHelpInboxAsApproved(
      pilotWithInbox,
      emptyFleetLetter.id,
      8
    );
    const updated = closedPilot.nationInbox?.items.find(
      (it) => it.id === emptyFleetLetter.id
    );
    expect(updated?.status).toBe('approved');
    expect(updated?.resolvedBy).toBe('commander');
    expect(updated?.resolvedChoice).toBe('approve');
    expect(updated?.resolvedDay).toBe(8);
  });

  it('5) every NationInboxKind has a non-empty command.inbox.kind.* translation in both vi.ts and en.ts', () => {
    for (const kind of ALL_NATION_INBOX_KINDS) {
      const key = `command.inbox.kind.${kind}` as keyof typeof EN_TRANSLATIONS;
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[key];
      const enVal = EN_TRANSLATIONS[key];
      expect(typeof viVal, `vi missing ${key}`).toBe('string');
      expect(viVal.trim().length, `vi empty ${key}`).toBeGreaterThan(0);
      expect(typeof enVal, `en missing ${key}`).toBe('string');
      expect(enVal.trim().length, `en empty ${key}`).toBeGreaterThan(0);
      // Must not leak raw snake_case key
      expect(viVal).not.toContain(kind);
      expect(enVal).not.toContain(kind);
    }
  });
});
