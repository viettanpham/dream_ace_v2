import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import { computeRaidCap, getFrontierPairs } from '../baseClashes';
import { refreshBaseEffects } from '../baseEffects';
import { runLifeUpdate } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { applyMissionBattleWin } from '../baseMissions';
import { createInitialBattleState } from '../combatInit';
import { getSectorFaction } from '../frontline';
import {
  cloneStorytellerConfig,
  computeDailyStorytellerPointGain,
  DEFAULT_STORYTELLER_CONFIG,
  getPilotStorytellerState,
  getWorldOpBattleMods,
  launchWorldOpForFaction,
  runStorytellerForDay,
  syncPilotStorytellerState,
} from '../worldOps';
import type { AdminConfig, PilotAccount } from '../../types/game';

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPilotFixture(name: string): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  useGameStore.getState().startCampaign(name, 'striker');
  const s = useGameStore.getState();
  return { pilot: s.pilot, adminConfig: s.adminConfig };
}

function withEnemyLeader(
  pilot: PilotAccount,
  leaderId: 'l1-varnus' | 'l2-seraphine' | 'l3-morgana' | 'l4-evangeline'
): PilotAccount {
  return {
    ...pilot,
    enemyFaction: {
      name: pilot.enemyFaction?.name ?? 'Hostile',
      termStartMonth: pilot.enemyFaction?.termStartMonth ?? 1,
      termsServed: pilot.enemyFaction?.termsServed ?? 1,
      approval: pilot.enemyFaction?.approval ?? 50,
      approvalVss: pilot.enemyFaction?.approvalVss ?? 50,
      startHostileCount: pilot.enemyFaction?.startHostileCount ?? 1,
      startAlliedCount: pilot.enemyFaction?.startAlliedCount ?? 1,
      history: pilot.enemyFaction?.history ?? [],
      ...(pilot.enemyFaction ?? {}),
      leaderId,
      fund: 10000,
    },
  };
}

describe('STORY-1a: Storyteller & World Operations', () => {
  it('1. points accrue with doctrine mult and quiet days block buying', () => {
    const { pilot: basePilot, adminConfig } = createPilotFixture('story1a-p1');
    const stCfg = cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG);
    stCfg.pointsPerDay = 10;
    stCfg.growthPctPerYear = 0;

    // Neutral enemy fund (10,000 CR => fund factor 1.0) so doctrine mult is isolated
    const aggrPilot = withEnemyLeader(basePilot, 'l1-varnus');
    const balPilot = withEnemyLeader(basePilot, 'l4-evangeline');

    const gainAggr = computeDailyStorytellerPointGain(
      aggrPilot,
      'hostile',
      0,
      stCfg,
      adminConfig.nation,
      adminConfig.worldTime
    );
    const gainBal = computeDailyStorytellerPointGain(
      balPilot,
      'hostile',
      0,
      stCfg,
      adminConfig.nation,
      adminConfig.worldTime
    );
    expect(gainAggr).toBe(12.5);
    expect(gainBal).toBe(10);

    // Give enough points to buy any op, but set quietUntilDay > day => blocked from buying
    const quietPilot: PilotAccount = {
      ...aggrPilot,
      storyteller: syncPilotStorytellerState({
        hostile: { points: 500, quietUntilDay: 20, ops: [], history: [] },
        allied: { points: 0, quietUntilDay: 0, ops: [], history: [] },
      }),
    };
    const res = runStorytellerForDay(
      quietPilot,
      10,
      { ...adminConfig, storyteller: stCfg },
      seededRng(11)
    );
    const afterSt = getPilotStorytellerState(res.pilot);
    // Still accrued points, but bought 0 ops because day (10) < quietUntilDay (20)
    expect(afterSt.byFaction.hostile.points).toBeCloseTo(512.5, 2);
    expect(afterSt.byFaction.hostile.ops.length).toBe(0);
  });

  it('2. deu_dan buys one op per day while don_dap waits until 2x max cost then buys a wave', () => {
    const { pilot: basePilot, adminConfig } = createPilotFixture('story1a-p2');
    const stBase = cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG);
    stBase.pointsPerDay = 10;
    stBase.growthPctPerYear = 0;

    // deu_dan with 700 points buys exactly 1 op on day 5
    const richPilot: PilotAccount = {
      ...withEnemyLeader(basePilot, 'l4-evangeline'),
      storyteller: syncPilotStorytellerState({
        hostile: { points: 700, quietUntilDay: 0, ops: [], history: [] },
        allied: { points: 0, quietUntilDay: 999, ops: [], history: [] },
      }),
    };
    const deuCfg = { ...cloneStorytellerConfig(stBase), mode: 'deu_dan' as const };
    const deuRes = runStorytellerForDay(
      richPilot,
      5,
      { ...adminConfig, storyteller: deuCfg },
      seededRng(21)
    );
    expect(
      getPilotStorytellerState(deuRes.pilot).byFaction.hostile.ops.length
    ).toBe(1);

    // don_dap: max enabled cost = 300 => threshold = 600
    const donCfg = { ...cloneStorytellerConfig(stBase), mode: 'don_dap' as const };
    const belowThresholdPilot: PilotAccount = {
      ...withEnemyLeader(basePilot, 'l4-evangeline'),
      storyteller: syncPilotStorytellerState({
        hostile: { points: 500, quietUntilDay: 0, ops: [], history: [] },
        allied: { points: 0, quietUntilDay: 999, ops: [], history: [] },
      }),
    };
    const waitRes = runStorytellerForDay(
      belowThresholdPilot,
      5,
      { ...adminConfig, storyteller: donCfg },
      seededRng(22)
    );
    expect(
      getPilotStorytellerState(waitRes.pilot).byFaction.hostile.ops.length
    ).toBe(0);

    // At 700 (>= 600), don_dap buys a wave (>1 op) on the same day
    const waveRes = runStorytellerForDay(
      richPilot,
      5,
      { ...adminConfig, storyteller: donCfg },
      seededRng(23)
    );
    expect(
      getPilotStorytellerState(waveRes.pilot).byFaction.hostile.ops.length
    ).toBeGreaterThan(1);
  });

  it('3. tong_tan_cong starts raids beyond computeRaidCap and adds +20% enemy ships only in the area', () => {
    const { pilot: rawPilot, adminConfig } = createPilotFixture('story1a-p3');
    // Start with all bases calm (no pre-existing initial raid) so we explicitly test raid start & cap bypass
    const basePilot: PilotAccount = {
      ...rawPilot,
      baseStates: Object.fromEntries(
        Object.entries(rawPilot.baseStates ?? {}).map(([id, st]) => [
          id,
          { ...st, underAttack: false, attackFromSectorId: null },
        ])
      ),
    };
    const lifeCfg = cloneBaseLifeConfig(adminConfig.baseLife ?? DEFAULT_BASE_LIFE_CONFIG);
    const pairs = getFrontierPairs(basePilot);
    expect(pairs.length).toBeGreaterThan(0);

    // Set normal raidCap very low (1) so launching an offensive clearly exceeds it
    lifeCfg.clashes.raidMin = 1;
    lifeCfg.clashes.raidMax = 1;
    const cap = computeRaidCap(pairs.length, lifeCfg);
    expect(cap).toBe(1);

    // Pick an allied frontier base with at least 1 allied frontier neighbour if available
    const stCfg = cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG);
    const launchRes = launchWorldOpForFaction(
      basePilot,
      'hostile',
      'tong_tan_cong',
      null,
      10,
      { ...adminConfig, baseLife: lifeCfg, storyteller: stCfg },
      seededRng(31),
      { free: true, skipQuietCheck: true }
    );
    expect(launchRes.ok).toBe(true);
    expect(launchRes.op?.status).toBe('active');
    const op = launchRes.op!;

    // Verify raids started with raidFromWorldOp: true
    const worldOpRaids = Object.entries(launchRes.pilot.baseStates ?? {}).filter(
      ([, st]) => st.underAttack && st.raidFromWorldOp === true
    );
    expect(worldOpRaids.length).toBeGreaterThanOrEqual(1);
    expect(worldOpRaids.length).toBeLessThanOrEqual(5);

    // Find a base outside op.areaIds and not adjacent to op.targetId so op.targetId keeps its hostile frontier
    const outsideNode =
      getMapNodes().find(
        (n) =>
          getSectorFaction(basePilot, n.id) === 'allied' &&
          !op.areaIds.includes(n.id)
      ) ??
      [...getMapNodes()]
        .reverse()
        .find((n) => !op.areaIds.includes(n.id) && n.id !== op.targetId);
    expect(outsideNode).toBeDefined();
    const outsideId = outsideNode!.id;
    const pilotWithOutsideAllied: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [outsideId]: {
          ...(basePilot.baseStates?.[outsideId] ?? {
            faction: 'allied',
            status: 'operational',
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
          }),
          faction: 'allied',
          status: 'operational',
          underAttack: false,
        },
      },
    };
    const withExistingRaid: PilotAccount = {
      ...pilotWithOutsideAllied,
      baseStates: {
        ...pilotWithOutsideAllied.baseStates,
        [outsideId]: {
          ...pilotWithOutsideAllied.baseStates![outsideId],
          underAttack: true,
          raidDeadlineDay: 15,
        },
      },
    };
    const beyondCapRes = launchWorldOpForFaction(
      withExistingRaid,
      'hostile',
      'tong_tan_cong',
      op.targetId,
      10,
      { ...adminConfig, baseLife: lifeCfg, storyteller: stCfg },
      seededRng(32),
      { free: true, skipQuietCheck: true }
    );
    const totalActiveRaids = Object.values(
      beyondCapRes.pilot.baseStates ?? {}
    ).filter((st) => st.underAttack).length;
    expect(totalActiveRaids).toBeGreaterThan(cap);

    // Verify +20% enemy ships applies ONLY inside op.areaIds, NOT outside
    const battleCfg: Partial<AdminConfig> = {
      ...adminConfig,
      baseLife: lifeCfg,
      storyteller: stCfg,
      battleSizeOverride: null,
      forceCommit: {
        ...adminConfig.forceCommit!,
        switchOn: false,
      },
      sectorSizeRanges: {
        [op.targetId]: { fixed: 10 },
        [outsideId]: { fixed: 10 },
      },
    };
    const inAreaBaseline = createInitialBattleState(
      pilotWithOutsideAllied,
      op.targetId,
      seededRng(33),
      null,
      battleCfg,
      'patrol'
    );
    const inAreaWithOp = createInitialBattleState(
      beyondCapRes.pilot,
      op.targetId,
      seededRng(33),
      null,
      battleCfg,
      'patrol'
    );
    const inAreaBaseEnemies = inAreaBaseline.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    const inAreaOpEnemies = inAreaWithOp.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    expect(inAreaOpEnemies).toBeGreaterThan(inAreaBaseEnemies);
    expect(inAreaWithOp.worldOps?.some((w) => w.kind === 'tong_tan_cong')).toBe(
      true
    );

    const outAreaBaseline = createInitialBattleState(
      pilotWithOutsideAllied,
      outsideId,
      seededRng(34),
      null,
      battleCfg,
      'patrol'
    );
    const outAreaWithOp = createInitialBattleState(
      beyondCapRes.pilot,
      outsideId,
      seededRng(34),
      null,
      battleCfg,
      'patrol'
    );
    const outBaseEnemies = outAreaBaseline.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    const outOpEnemies = outAreaWithOp.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    expect(outOpEnemies).toBe(outBaseEnemies);
    expect(outAreaWithOp.worldOps ?? []).toHaveLength(0);
  });

  it('4. pha_hoai counter mission win -> op becomes countered with no battle or base effect', () => {
    const { pilot: basePilot, adminConfig } = createPilotFixture('story1a-p4');
    const stCfg = cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG);
    const launchRes = launchWorldOpForFaction(
      basePilot,
      'hostile',
      'pha_hoai',
      null,
      10,
      { ...adminConfig, storyteller: stCfg },
      seededRng(41),
      { free: true, skipQuietCheck: true, subKind: 'phong_toa_tiep_te' }
    );
    expect(launchRes.ok).toBe(true);
    const op = launchRes.op!;
    expect(op.status).toBe('countdown');
    expect(op.missionId).toBeDefined();
    expect(op.counterBaseId).toBeDefined();

    // Board has the chong_pha_hoai counter mission
    const boardMissions =
      launchRes.pilot.baseStates?.[op.counterBaseId!]?.life?.missions ?? [];
    const counterMission = boardMissions.find((m) => m.id === op.missionId);
    expect(counterMission?.kind).toBe('chong_pha_hoai');
    expect(counterMission?.opId).toBe(op.id);

    // Commander wins the counter mission -> op becomes 'countered', removed from active ops
    const afterWin = applyMissionBattleWin(
      launchRes.pilot,
      op.missionId!,
      adminConfig.baseLife,
      11
    );
    const stAfter = getPilotStorytellerState(afterWin);
    expect(stAfter.ops.find((o) => o.id === op.id)).toBeUndefined();
    const histEntry = stAfter.history.find((o) => o.id === op.id);
    expect(histEntry?.status).toBe('countered');

    // No battle mods and no baseEffects 'world_op' supply/income penalty
    const battleMods = getWorldOpBattleMods(afterWin, op.targetId);
    expect(battleMods.worldOps).toHaveLength(0);
    expect(battleMods.ally.damagePct).toBe(0);
    const refreshed = refreshBaseEffects(afterWin, adminConfig);
    const effRows = refreshed.baseStates?.[op.targetId]?.life?.effectRows ?? [];
    expect(effRows.filter((r) => r.src === 'world_op')).toHaveLength(0);
  });

  it('5. storyteller.enabled = false produces identical world state for a fixed seed', () => {
    const { pilot: basePilot, adminConfig } = createPilotFixture('story1a-p5');
    const lifeCfg = cloneBaseLifeConfig(
      adminConfig.baseLife ?? DEFAULT_BASE_LIFE_CONFIG
    );
    const disabledStoryteller = {
      ...cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG),
      enabled: false,
    };

    const runMultiDay = (
      startPilot: PilotAccount,
      cfgOverride: Partial<AdminConfig>
    ): PilotAccount => {
      let cur = startPilot;
      const rng = seededRng(555);
      for (let d = 1; d <= 10; d++) {
        const res = runLifeUpdate(
          cur,
          lifeCfg,
          d,
          rng,
          cfgOverride.baseSiege,
          cfgOverride.worldTime,
          cfgOverride.nation,
          cfgOverride.baseBuffs,
          cfgOverride.baseCapture,
          cfgOverride.baseTypes,
          cfgOverride.forceCommit,
          cfgOverride
        );
        cur = res.pilot;
      }
      return cur;
    };

    const runA = runMultiDay(basePilot, {
      ...adminConfig,
      storyteller: disabledStoryteller,
    });
    const runB = runMultiDay(basePilot, {
      ...adminConfig,
      storyteller: {
        ...disabledStoryteller,
        mode: 'don_dap',
        pointsPerDay: 999,
      },
    });

    const normalizeMissionIds = (p: PilotAccount): PilotAccount => ({
      ...p,
      baseStates: Object.fromEntries(
        Object.entries(p.baseStates ?? {}).map(([id, st]) => [
          id,
          st.life?.missions
            ? {
                ...st,
                life: {
                  ...st.life,
                  missions: st.life.missions.map((m, idx) => ({
                    ...m,
                    id: `bm_norm_${idx}`,
                  })),
                },
              }
            : st,
        ])
      ),
    });

    expect(runA.storyteller).toBeUndefined();
    expect(runB.storyteller).toBeUndefined();
    expect(normalizeMissionIds(runA)).toEqual(normalizeMissionIds(runB));
  });
});
