import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import type { AdminConfig, BaseLifeConfig, PilotAccount } from '../../types/game';
import {
  addBaseBuffEvent,
  applyMonthlyBaseBuffDecay,
  BASE_BUFF_IDS,
  DEFAULT_BASE_BUFFS_CONFIG,
  getBaseBuffView,
} from '../baseBuffs';
import { getFrontierPairs, resolveClashesForDay } from '../baseClashes';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { DEFAULT_BASE_SIEGE_CONFIG } from '../baseSiege';
import { createInitialBattleState } from '../combat';
import {
  advanceCampaignMonth,
  applyBattleBaseConsequences,
  getBaseState,
} from '../mapWorld';
import { createFreshCampaignState } from '../migration';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK BR-5 — Base buffs B1-B7 engine', () => {
  it('(a) defend lost at our base -> Cảnh giác R3 for us; next battle there our units +15% HP/shield, +9% DEF, enemy nothing', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    expect(alliedNode).toBeTruthy();

    const adminCfg: Partial<AdminConfig> = {
      ...fresh.adminConfig,
      events: [],
      baseBuffs: DEFAULT_BASE_BUFFS_CONFIG,
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: false,
          garrison: false,
          chiVien: false,
        },
      },
    };

    const basePilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          faction: 'allied',
          buffs: undefined,
        },
      },
    };

    const afterLostDefend = addBaseBuffEvent(
      basePilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'lose',
        battleKind: 'defend',
      },
      5,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      afterLostDefend.baseStates[alliedNode.id].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    ).toBe(3);

    const battleNoBuff = createInitialBattleState(
      basePilot,
      alliedNode.id,
      makeSeededRng(42),
      4,
      adminCfg,
      'defend',
      null,
      undefined,
      1_700_000_000_000
    );
    const battleWithBuff = createInitialBattleState(
      afterLostDefend,
      alliedNode.id,
      makeSeededRng(42),
      4,
      adminCfg,
      'defend',
      null,
      undefined,
      1_700_000_000_000
    );

    const baseAllies = battleNoBuff.units.filter((u) => u.side === 'ally');
    const buffAllies = battleWithBuff.units.filter((u) => u.side === 'ally');
    expect(buffAllies.length).toBe(baseAllies.length);
    for (let i = 0; i < baseAllies.length; i++) {
      expect(buffAllies[i].derived.maxHp).toBe(
        Math.round(baseAllies[i].derived.maxHp * 1.15)
      );
      expect(buffAllies[i].derived.maxShield).toBe(
        Math.round(baseAllies[i].derived.maxShield * 1.15)
      );
      expect(buffAllies[i].derived.defenseRating).toBe(
        Math.round(baseAllies[i].derived.defenseRating * 1.09)
      );
    }

    const baseEnemies = battleNoBuff.units.filter((u) => u.side === 'enemy');
    const buffEnemies = battleWithBuff.units.filter((u) => u.side === 'enemy');
    expect(buffEnemies.length).toBe(baseEnemies.length);
    for (let i = 0; i < baseEnemies.length; i++) {
      expect(buffEnemies[i].derived.maxHp).toBe(baseEnemies[i].derived.maxHp);
      expect(buffEnemies[i].derived.maxShield).toBe(baseEnemies[i].derived.maxShield);
      expect(buffEnemies[i].derived.defenseRating).toBe(
        baseEnemies[i].derived.defenseRating
      );
    }

    const buffLog = battleWithBuff.log.find((e) => e.templateKey === 'log.baseBuffs');
    expect(buffLog).toBeTruthy();
    const formatted = formatCombatLogMessage('vi', buffLog!);
    expect(formatted).toContain('[Cảnh giác R3]');
    expect(formatted).toContain('+15% HP');
    expect(formatted).toContain('+15% khiên');
    expect(formatted).toContain('+9% DEF');
  });

  it('(b) monthly halving R4->R2, R3->R2, R2->R1, R1->removed', () => {
    const fresh = createFreshCampaignState();
    const sectorId = getMapNodes()[0].id;
    const makeWithRank = (rank: number): PilotAccount => ({
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [sectorId]: {
          ...fresh.pilot.baseStates[sectorId],
          buffs: {
            [BASE_BUFF_IDS.CANH_GIAC]: {
              rank,
              idle: 0,
              monthLog: [{ day: 1, source: 'player', outcome: 'win', delta: rank }],
            },
          },
        },
      },
    });

    const d4 = applyMonthlyBaseBuffDecay(makeWithRank(4), DEFAULT_BASE_BUFFS_CONFIG);
    expect(d4.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank).toBe(2);
    expect(d4.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.decay).toEqual({
      from: 4,
      to: 2,
    });
    expect(d4.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.monthLog).toEqual([]);

    const d3 = applyMonthlyBaseBuffDecay(makeWithRank(3), DEFAULT_BASE_BUFFS_CONFIG);
    expect(d3.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank).toBe(2);

    const d2 = applyMonthlyBaseBuffDecay(makeWithRank(2), DEFAULT_BASE_BUFFS_CONFIG);
    expect(d2.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank).toBe(1);

    const d1 = applyMonthlyBaseBuffDecay(makeWithRank(1), DEFAULT_BASE_BUFFS_CONFIG);
    expect(d1.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]).toBeUndefined();
  });

  it('(c) idle counter example N=3 (th1 event R1 0/3 -> th2 1/3 -> th3 2/3 -> th4 event R2 0/3 -> th5 1/3 -> th6 2/3 -> th7 3/3 halve R1, 0/3 -> th10 3/3 -> off)', () => {
    const fresh = createFreshCampaignState();
    const sectorId = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!.id;
    const getTP = (p: PilotAccount) =>
      p.baseStates[sectorId].buffs?.[BASE_BUFF_IDS.TUAN_PHONG];
    const settleMonth = (p: PilotAccount) =>
      advanceCampaignMonth(
        p,
        10,
        DEFAULT_BASE_SIEGE_CONFIG,
        undefined,
        makeSeededRng(7),
        undefined,
        undefined,
        undefined,
        DEFAULT_BASE_BUFFS_CONFIG
      ).pilot;

    // th1: patrol win -> R1, idle 0/3
    let pilot = addBaseBuffEvent(
      fresh.pilot,
      sectorId,
      { type: 'battle', source: 'player', holderOutcome: 'win', battleKind: 'patrol' },
      1,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(getTP(pilot)?.rank).toBe(1);
    expect(getTP(pilot)?.idle).toBe(0);

    // End of th1 (had event -> stays 0/3)
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(1);
    expect(getTP(pilot)?.idle).toBe(0);

    // End of th2 (idle month 1 -> 1/3)
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(1);
    expect(getTP(pilot)?.idle).toBe(1);

    // End of th3 (idle month 2 -> 2/3)
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(1);
    expect(getTP(pilot)?.idle).toBe(2);

    // During th4: patrol win -> R2, resets idle to 0/3
    pilot = addBaseBuffEvent(
      pilot,
      sectorId,
      { type: 'battle', source: 'player', holderOutcome: 'win', battleKind: 'patrol' },
      95,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(getTP(pilot)?.rank).toBe(2);
    expect(getTP(pilot)?.idle).toBe(0);

    // End of th4 (had event -> 0/3)
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(2);
    expect(getTP(pilot)?.idle).toBe(0);

    // End of th5 -> 1/3
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(2);
    expect(getTP(pilot)?.idle).toBe(1);

    // End of th6 -> 2/3
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(2);
    expect(getTP(pilot)?.idle).toBe(2);

    // End of th7 -> 3/3 -> halve R2 -> R1, idle 0/3
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.rank).toBe(1);
    expect(getTP(pilot)?.idle).toBe(0);
    expect(getTP(pilot)?.decay).toEqual({ from: 2, to: 1 });

    // End of th8 -> 1/3, th9 -> 2/3, th10 -> 3/3 -> off (removed)
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.idle).toBe(1);
    pilot = settleMonth(pilot);
    expect(getTP(pilot)?.idle).toBe(2);
    pilot = settleMonth(pilot);
    expect(getTP(pilot)).toBeUndefined();
  });

  it('(d) capture flips faction -> all buffs gone; NPC skirmish with npcRankFactor 1 adds same rank as player battle', () => {
    const fresh = createFreshCampaignState();
    const hostileNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(hostileNode).toBeTruthy();

    // Seed buffs on hostile base, then break siege so capture flips it to allied
    let hostileBuffed = addBaseBuffEvent(
      fresh.pilot,
      hostileNode.id,
      { type: 'battle', source: 'player', holderOutcome: 'win', battleKind: 'assault' },
      10,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      hostileBuffed.baseStates[hostileNode.id].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    ).toBe(1);
    hostileBuffed = {
      ...hostileBuffed,
      baseStates: {
        ...hostileBuffed.baseStates,
        [hostileNode.id]: {
          ...hostileBuffed.baseStates[hostileNode.id],
          siegeShield: 0,
          siegeHp: 1,
        },
      },
    };
    const captureRes = applyBattleBaseConsequences(
      hostileBuffed,
      hostileNode.id,
      true,
      'assault',
      DEFAULT_BASE_SIEGE_CONFIG,
      undefined,
      undefined,
      { attackerTotalMaxHp: 50_000, winnersCount: 8, losersCount: 4 },
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(captureRes.capturedFreshly).toBe(true);
    expect(getBaseState(captureRes.pilot, hostileNode.id).faction).toBe('allied');
    expect(captureRes.pilot.baseStates[hostileNode.id].buffs).toBeUndefined();

    // NPC skirmish with npcRankFactor = 1 adds the exact same rank as a player battle
    const clashCfg: BaseLifeConfig = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: true,
        clashes: true,
        chiVien: false,
      },
      clashes: {
        ...DEFAULT_BASE_LIFE_CONFIG.clashes,
        skirmishesPerUpdate: 1,
        raidMin: 0,
        raidMax: 0,
        raidRatioPct: 0,
      },
    };
    const lifePilot = initBaseLife(fresh.pilot, clashCfg, makeSeededRng(11));
    const frontierPairs = getFrontierPairs(lifePilot, clashCfg);
    expect(frontierPairs.length).toBeGreaterThan(0);
    const targetPair = frontierPairs[0];
    const preparedStates = { ...lifePilot.baseStates };
    for (const [id, bs] of Object.entries(preparedStates)) {
      const isPair = id === targetPair.alliedId || id === targetPair.hostileId;
      preparedStates[id] = {
        ...bs,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: bs.life
          ? {
              ...bs.life,
              score: isPair ? 85 : 10,
              garrison: { ready: 4, damagedUntil: [] },
            }
          : undefined,
      };
    }
    const preparedPilot: PilotAccount = { ...lifePilot, baseStates: preparedStates };
    const clashRes = resolveClashesForDay(
      preparedPilot,
      clashCfg,
      12,
      () => 0.01,
      DEFAULT_BASE_SIEGE_CONFIG,
      null,
      { ...DEFAULT_BASE_BUFFS_CONFIG, npcRankFactor: 1 }
    );
    expect(clashRes.skirmishesResolved).toBe(1);
    const skirmishNews = clashRes.news.find((n) => n.kind === 'skirmish')!;
    expect(skirmishNews).toBeTruthy();
    const allyId = skirmishNews.sectorId!;
    const hostileId = skirmishNews.otherId!;
    const winnerId = skirmishNews.params?.winner === 'allied' ? allyId : hostileId;
    const loserId = skirmishNews.params?.loserId as string;

    // Compare winner/loser ranks against direct player battle win/lose
    const playerWinPilot = addBaseBuffEvent(
      fresh.pilot,
      winnerId,
      { type: 'battle', source: 'player', holderOutcome: 'win' },
      12,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    const playerLosePilot = addBaseBuffEvent(
      fresh.pilot,
      loserId,
      { type: 'battle', source: 'player', holderOutcome: 'lose' },
      12,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      clashRes.pilot.baseStates[winnerId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    ).toBe(
      playerWinPilot.baseStates[winnerId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    );
    expect(
      clashRes.pilot.baseStates[winnerId].buffs?.[BASE_BUFF_IDS.SI_KHI]?.rank
    ).toBe(
      playerWinPilot.baseStates[winnerId].buffs?.[BASE_BUFF_IDS.SI_KHI]?.rank
    );
    expect(
      clashRes.pilot.baseStates[loserId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    ).toBe(
      playerLosePilot.baseStates[loserId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank
    );
  });

  it('(e) getBaseBuffView reason text for 3 player wins + 1 NPC clash after decay R4->R2', () => {
    const fresh = createFreshCampaignState();
    const sectorId = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!.id;

    // Start with Sĩ khí R4, then decay at month start -> R2 with decay { from: 4, to: 2 }
    let pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [sectorId]: {
          ...fresh.pilot.baseStates[sectorId],
          buffs: {
            [BASE_BUFF_IDS.SI_KHI]: {
              rank: 4,
              idle: 0,
              monthLog: [{ day: 1, source: 'player', outcome: 'win', delta: 4 }],
            },
          },
        },
      },
    };
    pilot = applyMonthlyBaseBuffDecay(pilot, DEFAULT_BASE_BUFFS_CONFIG);

    // Check decay-only reason text before any new events this month
    const viewDecayOnly = getBaseBuffView(pilot, sectorId, 'vi', DEFAULT_BASE_BUFFS_CONFIG);
    expect(viewDecayOnly.length).toBe(1);
    expect(viewDecayOnly[0].reasonText).toBe('Giảm R4->R2 từ tháng trước');

    // Add 3 player wins + 1 NPC clash win -> Sĩ khí R6 (+18% công, +12% né)
    for (let i = 0; i < 3; i++) {
      pilot = addBaseBuffEvent(
        pilot,
        sectorId,
        { type: 'battle', source: 'player', holderOutcome: 'win' },
        35 + i,
        DEFAULT_BASE_BUFFS_CONFIG
      );
    }
    pilot = addBaseBuffEvent(
      pilot,
      sectorId,
      { type: 'battle', source: 'npc_clash', holderOutcome: 'win' },
      40,
      DEFAULT_BASE_BUFFS_CONFIG
    );

    const view = getBaseBuffView(pilot, sectorId, 'vi', DEFAULT_BASE_BUFFS_CONFIG);
    const siKhiRow = view.find((r) => r.id === BASE_BUFF_IDS.SI_KHI)!;
    expect(siKhiRow).toBeTruthy();
    expect(siKhiRow.rank).toBe(6);
    expect(siKhiRow.effectText).toBe('+18% công, +12% né');
    expect(siKhiRow.reasonText).toBe(
      '[R4->R2] Thắng 4 trận: 3 trận chỉ huy đánh, 1 trận NPC giao tranh'
    );
    expect(siKhiRow.reasonText.toLowerCase()).not.toContain(' anh');
    // Rank 0 rows are not returned
    expect(view.every((r) => r.rank > 0)).toBe(true);
  });
});
