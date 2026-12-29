import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  CombatUnit,
  Fleet,
  FleetLogEntry,
  PilotAccount,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  appendFleetLog,
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  FLEET_BATTLE_LOG_MAX_SIZE,
  queryFleetBattleLog,
  sanitizeCommanderOpenRoadConfig,
  sanitizePilotFleetLog,
  settlePostBattleFleetLosses,
} from '../fleets';
import { payAutoClashCommanderReward } from '../fleetSupport';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';
import { createTaskForce, recallTaskForce } from '../taskForces';

function makeCmdrFleet(
  id: string,
  name: string,
  sectorId: string,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: 100,
    flagship: DEFAULT_FLEETS_CONFIG.flagships[0].id,
    role: 'reserve',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready: 30, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

function makeTestWorld(fleets: Fleet[], worldDay = 20): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const adminConfig: AdminConfig = createDefaultAdminConfig();
  adminConfig.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  adminConfig.baseLife.switches.life = true;
  adminConfig.baseLife.switches.economy = true;
  adminConfig.baseLife.switches.security = true;
  adminConfig.nation = {
    ...DEFAULT_NATION_CONFIG,
    switches: { ...DEFAULT_NATION_CONFIG.switches, battleFund: true },
  };
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    fleetLogSize: 100,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      openRoad: sanitizeCommanderOpenRoadConfig({
        ...DEFAULT_COMMANDER_FLEETS_CONFIG.openRoad,
        on: true,
        minWinPct: 10,
      }),
    },
  };

  const fresh = createFreshCampaignState('FleetLogCmdr', 'striker', () => 0.5);
  let pilot: PilotAccount = initBaseLife(fresh.pilot, adminConfig.baseLife);
  const nextBaseStates: PilotAccount['baseStates'] = {};
  for (const node of getMapNodes()) {
    const prev = pilot.baseStates[node.id];
    const faction = node.id === 'debris_belt' ? 'hostile' : 'allied';
    nextBaseStates[node.id] = {
      ...(prev ?? {
        faction,
        battleCount: 0,
        lastBattleMonth: 0,
        underAttack: false,
      }),
      faction,
      underAttack: false,
      life: prev?.life
        ? {
            ...prev.life,
            score: 10,
          }
        : prev?.life,
    };
  }
  pilot = {
    ...pilot,
    credits: 1000,
    warPoints: 100,
    worldClock: {
      ...(pilot.worldClock ?? { worldDay: 1, dayProgress: 0 }),
      worldDay,
    },
    fleets: {
      ally: fleets,
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
    fleetLog: [],
    taskForces: [],
    baseStates: nextBaseStates,
  };
  return { pilot, adminConfig };
}

describe('FLEET-LOG-1: Commander fleet battle log data', () => {
  it('1) records both win and loss with exact rewards and no double counting across multiple fleets', () => {
    const f1 = makeCmdrFleet('cmdr_1', 'Hạm 1', 'border_outpost');
    const f2 = makeCmdrFleet('cmdr_2', 'Hạm 2', 'border_outpost');
    const { pilot: p0, adminConfig } = makeTestWorld([f1, f2], 25);

    const crStart = p0.credits;
    const wpStart = p0.warPoints;

    // Multi-fleet WIN (2 Commander fleets sharing the same fight reward -> must not double count)
    const winRes = payAutoClashCommanderReward(
      p0,
      {
        allyPlan: {
          entries: [
            {
              fleetId: 'cmdr_1',
              fleetName: 'Hạm 1',
              faction: 'ally',
              kind: 'commander',
              sent: 6,
              power: 600,
            },
            {
              fleetId: 'cmdr_2',
              fleetName: 'Hạm 2',
              faction: 'ally',
              kind: 'commander',
              sent: 4,
              power: 400,
            },
          ],
          totalGearSent: 10,
          nationalGearSent: 0,
          cmdrGearSent: 10,
          totalPower: 1000,
        },
        totalGearSent: 10,
        sectorId: 'border_outpost',
        day: 25,
        won: true,
        enemyCount: 6,
        enemyLevel: 5,
        enemyDestroyed: 6,
        battleType: 'defend',
      },
      adminConfig
    );

    expect(winRes.paidCr).toBeGreaterThan(0);

    // LOSS with 0 enemy destroyed (still MUST be recorded, never skipped)
    const lossRes = payAutoClashCommanderReward(
      winRes.pilot,
      {
        allyPlan: {
          entries: [
            {
              fleetId: 'cmdr_1',
              fleetName: 'Hạm 1',
              faction: 'ally',
              kind: 'commander',
              sent: 5,
              power: 500,
            },
          ],
          totalGearSent: 5,
          nationalGearSent: 0,
          cmdrGearSent: 5,
          totalPower: 500,
        },
        totalGearSent: 5,
        sectorId: 'vanguard_shipyard',
        day: 26,
        won: false,
        enemyCount: 5,
        enemyLevel: 5,
        enemyDestroyed: 0,
        battleType: 'attack',
      },
      adminConfig
    );

    // Manual battle settlement with 1 Commander fleet
    const manualRes = settlePostBattleFleetLosses(
      lossRes.pilot,
      [
        {
          id: 'u1',
          side: 'ally',
          forceGroup: 'fleet',
          fleetId: 'cmdr_2',
          alive: true,
        } as unknown as CombatUnit,
      ],
      27,
      adminConfig,
      ['cmdr_2'],
      'aegis_relay',
      {
        won: true,
        battleType: 'pirate',
        cr: 320,
        wp: 18,
        exp: 95,
        isManual: true,
      }
    );

    const autoOnly = queryFleetBattleLog(lossRes.pilot);
    // 2 rows from 2-fleet win + 1 row from loss = 3 rows total
    expect(autoOnly.rows.length).toBe(3);
    expect(autoOnly.rows.filter((r) => r.won === true).length).toBe(2);
    expect(autoOnly.rows.filter((r) => r.won === false).length).toBe(1);
    // Exact sum of logged rewards == exact wallet gain (never double-counted)
    expect(autoOnly.totals.cr).toBe(lossRes.pilot.credits - crStart);
    expect(autoOnly.totals.wp).toBe(lossRes.pilot.warPoints - wpStart);
    expect(autoOnly.totals.exp).toBe(winRes.paidExp + lossRes.paidExp);

    // Manual battle row also recorded with exact battleType and rewards
    const allRows = queryFleetBattleLog(manualRes.pilot);
    expect(allRows.rows.length).toBe(4);
    expect(allRows.rows[0].day).toBe(27);
    expect(allRows.rows[0].battleType).toBe('pirate');
    expect(allRows.rows[0].cr).toBe(320);
    expect(allRows.rows[0].wp).toBe(18);
    expect(allRows.rows[0].exp).toBe(95);
  });

  it('2) keeps taskForceName on battle log entries after the task force ends', () => {
    const f1 = makeCmdrFleet('cmdr_1', 'Hạm Xung Kích', 'border_outpost');
    const f2 = makeCmdrFleet('cmdr_2', 'Hạm Hộ Tống', 'border_outpost');
    const { pilot: p0, adminConfig } = makeTestWorld([f1, f2], 30);

    const tfRes = createTaskForce(
      p0,
      {
        name: 'Đội Sấm Sét',
        mission: 'border',
        targetSectorId: 'border_outpost',
        members: [
          { fleetId: 'cmdr_1', gear: 30, whenBusy: 'now' },
          { fleetId: 'cmdr_2', gear: 30, whenBusy: 'now' },
        ],
        days: 10,
      },
      { currentDay: 30, adminConfig }
    );
    expect(tfRes.ok).toBe(true);
    const tfId = tfRes.taskForce!.id;

    // Fight while in the Task Force
    const fightRes = payAutoClashCommanderReward(
      tfRes.pilot,
      {
        allyPlan: {
          entries: [
            {
              fleetId: 'cmdr_1',
              fleetName: 'Hạm Xung Kích',
              faction: 'ally',
              kind: 'commander',
              sent: 6,
              power: 600,
            },
          ],
          totalGearSent: 6,
          nationalGearSent: 0,
          cmdrGearSent: 6,
          totalPower: 600,
        },
        totalGearSent: 6,
        sectorId: 'border_outpost',
        day: 31,
        won: true,
        enemyCount: 5,
        enemyLevel: 4,
        enemyDestroyed: 5,
        battleType: 'defend',
      },
      adminConfig
    );

    // End / recall the task force so it is removed from pilot.taskForces
    const endedRes = recallTaskForce(fightRes.pilot, tfId, {
      currentDay: 32,
      adminConfig,
      reason: 'recall',
    });
    expect(endedRes.ok).toBe(true);
    expect(
      (endedRes.pilot.taskForces ?? []).find((t) => t.id === tfId)
    ).toBeUndefined();

    // Task force name is still stamped on the battle row & filterable!
    const q = queryFleetBattleLog(endedRes.pilot, {
      taskForceName: 'Đội Sấm Sét',
    });
    expect(q.rows.length).toBe(1);
    expect(q.rows[0].taskForceName).toBe('Đội Sấm Sét');
    expect(q.rows[0].taskForceId).toBe(tfId);
    expect(q.rows[0].fleetName).toBe('Hạm Xung Kích');
  });

  it('3) keeps the newest 500 battles even after hundreds of movement lines with fleetLogSize=100', () => {
    const f1 = makeCmdrFleet('cmdr_1', 'Hạm 1', 'border_outpost');
    const { pilot: p0 } = makeTestWorld([f1], 1);

    let log: FleetLogEntry[] = [];
    // Push 505 battle entries (days 1..505)
    const battles: FleetLogEntry[] = [];
    for (let d = 1; d <= 505; d++) {
      battles.push({
        day: d,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: { won: true, cmdrCr: 10 },
        battle: {
          day: d,
          fleetId: 'cmdr_1',
          fleetName: 'Hạm 1',
          baseId: 'border_outpost',
          battleType: 'patrol',
          won: true,
          cr: 10,
          wp: 1,
          exp: 5,
        },
      });
    }
    log = appendFleetLog(log, battles, 100);

    // Push 250 movement/order entries afterwards -> must NOT push battles out!
    const moves: FleetLogEntry[] = [];
    for (let i = 1; i <= 250; i++) {
      moves.push({
        day: 510 + i,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: i % 2 === 0 ? 'arrive' : 'order_cmd',
        params: { sectorId: 'aegis_relay' },
      });
    }
    log = appendFleetLog(log, moves, 100);

    const pilotAfter: PilotAccount = { ...p0, fleetLog: log };
    const q = queryFleetBattleLog(pilotAfter);
    const nonBattleCount = log.filter((e) => e.kind !== 'battle').length;

    expect(FLEET_BATTLE_LOG_MAX_SIZE).toBe(500);
    expect(q.rows.length).toBe(500);
    // Newest 500 kept (days 505 down to 6), oldest 5 (days 1..5) trimmed
    expect(q.rows[0].day).toBe(505);
    expect(q.rows[q.rows.length - 1].day).toBe(6);
    // Non-battle entries still capped at fleetLogSize (100)
    expect(nonBattleCount).toBe(100);
  });

  it('4) filters by fleet, task force, base, battle type, and win/loss; returns newest first with exact totals', () => {
    const f1 = makeCmdrFleet('cmdr_1', 'Hạm Alpha', 'border_outpost');
    const f2 = makeCmdrFleet('cmdr_2', 'Hạm Beta', 'aegis_relay');
    const { pilot: p0 } = makeTestWorld([f1, f2], 40);

    const entries: FleetLogEntry[] = [
      {
        day: 10,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: {},
        battle: {
          day: 10,
          fleetId: 'cmdr_1',
          fleetName: 'Hạm Alpha',
          taskForceName: 'Đội Bắc',
          baseId: 'border_outpost',
          battleType: 'defend',
          won: true,
          cr: 100,
          wp: 10,
          exp: 50,
        },
      },
      {
        day: 12,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: {},
        battle: {
          day: 12,
          fleetId: 'cmdr_1',
          fleetName: 'Hạm Alpha',
          taskForceName: 'Đội Bắc',
          baseId: 'debris_belt',
          battleType: 'open_road',
          won: false,
          cr: 25,
          wp: 2,
          exp: 15,
        },
      },
      {
        day: 15,
        faction: 'ally',
        fleetId: 'cmdr_2',
        kind: 'battle',
        params: {},
        battle: {
          day: 15,
          fleetId: 'cmdr_2',
          fleetName: 'Hạm Beta',
          baseId: 'aegis_relay',
          battleType: 'escort',
          won: true,
          cr: 200,
          wp: 20,
          exp: 80,
        },
      },
      {
        day: 15,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: {},
        battle: {
          day: 15,
          fleetId: 'cmdr_1',
          fleetName: 'Hạm Alpha',
          taskForceName: 'Đội Bắc',
          baseId: 'border_outpost',
          battleType: 'defend',
          won: true,
          cr: 150,
          wp: 15,
          exp: 60,
        },
      },
    ];

    const pilot: PilotAccount = { ...p0, fleetLog: entries };

    // All rows newest first (day 15 later entry first, then earlier day 15, then day 12, then day 10)
    const all = queryFleetBattleLog(pilot);
    expect(all.rows.map((r) => `${r.day}:${r.fleetId}`)).toEqual([
      '15:cmdr_1',
      '15:cmdr_2',
      '12:cmdr_1',
      '10:cmdr_1',
    ]);
    expect(all.totals).toEqual({ cr: 475, wp: 47, exp: 205 });

    // Combined filters: fleet + taskForce + base + battleType + won
    const filtered = queryFleetBattleLog(pilot, {
      fleetId: 'cmdr_1',
      taskForceName: 'Đội Bắc',
      baseId: 'border_outpost',
      battleType: 'defend',
      won: true,
    });
    expect(filtered.rows.length).toBe(2);
    expect(filtered.rows.map((r) => r.day)).toEqual([15, 10]);
    expect(filtered.totals).toEqual({ cr: 250, wp: 25, exp: 110 });

    // Loss filter
    const losses = queryFleetBattleLog(pilot, { won: false });
    expect(losses.rows.length).toBe(1);
    expect(losses.rows[0].battleType).toBe('open_road');
    expect(losses.totals).toEqual({ cr: 25, wp: 2, exp: 15 });
  });

  it('5) reads old save-16 battle entries without structured battle field without crashing', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const f1 = makeCmdrFleet('cmdr_1', 'Hạm Cũ', 'border_outpost');
    const { pilot: p0 } = makeTestWorld([f1], 50);

    const legacyRaw = [
      // Minimal legacy entry with empty params and no battle field
      {
        day: 8,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: {},
      },
      // Legacy reward entry with old params shape
      {
        day: 9,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: {
          fleetLabel: 'Hạm Cũ',
          sectorId: 'border_outpost',
          cmdrCr: 80,
          cmdrWp: 6,
          cmdrExp: 40,
          won: true,
        },
        textVi: 'Hạm Cũ: +80 CR, +6 WP, +40 EXP vào ví chỉ huy',
      },
      // Auxiliary loss-only entry should be ignored by queryFleetBattleLog
      {
        day: 9,
        faction: 'ally',
        fleetId: 'cmdr_1',
        kind: 'battle',
        params: { logPhase: 'losses', losses: 2 },
      },
    ];

    const sanitized = sanitizePilotFleetLog(legacyRaw, 100);
    expect(sanitized).toBeDefined();
    expect(sanitized!.length).toBe(3);

    const pilot: PilotAccount = { ...p0, fleetLog: sanitized };
    const q = queryFleetBattleLog(pilot);
    expect(q.rows.length).toBe(2);
    expect(q.rows[0].day).toBe(9);
    expect(q.rows[0].legacy).toBe(true);
    expect(q.rows[0].cr).toBe(80);
    expect(q.rows[0].wp).toBe(6);
    expect(q.rows[0].exp).toBe(40);
    expect(q.rows[1].day).toBe(8);
    expect(q.rows[1].fleetName).toBe('Hạm Cũ');
    expect(q.rows[1].cr).toBe(0);
    expect(q.totals).toEqual({ cr: 80, wp: 6, exp: 40 });
  });
});
