import { afterEach, describe, expect, it } from 'vitest';
import { getRosterById } from '../../data/characterRoster';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import { translate } from '../../i18n';
import type { PilotAccount } from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { refreshBaseEffects } from '../baseEffects';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import {
  computeApprovalScore,
  computeFactionApprovals,
  doctrineBaseEffectProvider,
  getActiveEnemyLeaderId,
  initEnemyFactionState,
  runMonthlyEnemyFactionTick,
} from '../enemyFaction';
import { generateMapPack } from '../mapGenerator';
import { advanceCampaignMonth } from '../mapWorld';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBaseLifePilot(seed = 1): {
  pilot: PilotAccount;
  alliedIds: string[];
  hostileIds: string[];
} {
  const fresh = createFreshCampaignState('FoePilot', 'striker', mulberry32(seed));
  const withLife = initBaseLife(
    {
      ...fresh.pilot,
      campaignMonth: 1,
      worldClock: {
        ...fresh.pilot.worldClock,
        worldDay: 30,
      },
    },
    DEFAULT_BASE_LIFE_CONFIG
  );
  const nodes = getMapNodes();
  const alliedIds: string[] = [];
  const hostileIds: string[] = [];

  for (const node of nodes) {
    const faction = withLife.baseStates[node.id]?.faction ?? node.initialFaction;
    if (faction === 'allied') alliedIds.push(node.id);
    if (faction === 'hostile') hostileIds.push(node.id);
  }

  return {
    pilot: withLife,
    alliedIds,
    hostileIds,
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('FOE-1a — Enemy faction name, leaders, doctrine & Lòng dân', () => {
  it('1) same seed produces same faction name, custom WorldGen name wins, and old saves roll once stably on load', () => {
    const packA = generateMapPack({ nodeCount: 20, seed: 'UMBRA-42' });
    const packB = generateMapPack({ nodeCount: 20, seed: 'UMBRA-42' });
    expect(packA.enemyFactionName).toBeDefined();
    expect(DEFAULT_NATION_CONFIG.enemy.namePool).toContain(
      packA.enemyFactionName
    );
    expect(packB.enemyFactionName).toBe(packA.enemyFactionName);

    const customPack = generateMapPack({
      nodeCount: 20,
      seed: 'UMBRA-42',
      enemyFactionName: 'Liên bang Bóng Tối',
    });
    expect(customPack.enemyFactionName).toBe('Liên bang Bóng Tối');

    // Old save without enemyFaction rolls once deterministically on migrateSaveData
    const fresh = createFreshCampaignState('LegacyAce', 'striker', mulberry32(3));
    const rawOldPilot = { ...fresh.pilot };
    delete rawOldPilot.enemyFaction;

    const load1 = migrateSaveData(
      {
        pilot: rawOldPilot,
        adminConfig: { ...fresh.adminConfig, mapPack: packA },
      },
      CURRENT_SAVE_VERSION
    );
    const load2 = migrateSaveData(
      {
        pilot: rawOldPilot,
        adminConfig: { ...fresh.adminConfig, mapPack: packA },
      },
      CURRENT_SAVE_VERSION
    );
    expect(load1.pilot.enemyFaction?.name).toBe(packA.enemyFactionName);
    expect(load2.pilot.enemyFaction).toEqual(load1.pilot.enemyFaction);
    // Default ON rolls a deterministic leader; switch OFF leaves leaderId null
    expect(load1.pilot.enemyFaction?.leaderId).toBeTruthy();
    const offNationDefault = cloneNationConfig(DEFAULT_NATION_CONFIG);
    offNationDefault.switches.enemyLeaders = false;
    const loadOff = migrateSaveData(
      {
        pilot: rawOldPilot,
        adminConfig: {
          ...fresh.adminConfig,
          mapPack: packA,
          nation: offNationDefault,
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(loadOff.pilot.enemyFaction?.leaderId).toBeNull();
  });

  it('2) switch off -> no doctrine rows, no leader, and identical world/numbers for a fixed seed', () => {
    const { pilot, hostileIds } = makeBaseLifePilot(2);
    const offNationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    offNationCfg.switches.enemyLeaders = false;

    const initOff = initEnemyFactionState({
      seed: 'OFF-SEED',
      baseStates: pilot.baseStates,
      nationCfg: offNationCfg,
      month: 1,
    });
    expect(initOff.leaderId).toBeNull();

    const pilotWithFixtureLeader: PilotAccount = {
      ...pilot,
      enemyFaction: {
        ...initOff,
        leaderId: 'l2-seraphine',
        termsServed: 1,
      },
    };
    expect(getActiveEnemyLeaderId(pilotWithFixtureLeader, offNationCfg)).toBeNull();
    expect(
      doctrineBaseEffectProvider(pilotWithFixtureLeader, hostileIds[0], {
        nation: offNationCfg,
      })
    ).toEqual([]);

    const refreshedOff = refreshBaseEffects(pilotWithFixtureLeader, {
      nation: offNationCfg,
      baseLife: DEFAULT_BASE_LIFE_CONFIG,
    });
    expect(
      refreshedOff.baseStates[hostileIds[0]].life?.effectRows
    ).toBeUndefined();

    // Fixed-seed month tick with all switches OFF produces no leader/doctrine rows and is deterministic
    const allOffNationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    for (const k of Object.keys(allOffNationCfg.switches) as Array<
      keyof typeof allOffNationCfg.switches
    >) {
      allOffNationCfg.switches[k] = false;
    }
    const baseFresh = createFreshCampaignState(
      'OffFixed',
      'striker',
      mulberry32(9),
      undefined,
      undefined,
      undefined,
      undefined,
      allOffNationCfg
    );
    const tickOffA = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(99),
      DEFAULT_BASE_LIFE_CONFIG,
      allOffNationCfg
    );
    const tickOffB = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(99),
      DEFAULT_BASE_LIFE_CONFIG,
      allOffNationCfg
    );
    expect(tickOffA.pilot.enemyFaction?.leaderId).toBeNull();
    expect(
      Object.values(tickOffA.pilot.baseStates).some((bs) =>
        bs.life?.effectRows?.some((r) => r.src.startsWith('doctrine:'))
      )
    ).toBe(false);
    expect(tickOffA.pilot).toEqual(tickOffB.pilot);
  });

  it('3) Seraphine doctrine adds garrisonCapPlus 1 to HOSTILE bases only', () => {
    const { pilot, alliedIds, hostileIds } = makeBaseLifePilot(3);
    const onNationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    onNationCfg.switches.enemyLeaders = true;

    const withSeraphine: PilotAccount = {
      ...pilot,
      enemyFaction: {
        name: 'Đế quốc Umbra',
        leaderId: 'l2-seraphine',
        termStartMonth: 1,
        termsServed: 1,
        approval: 65,
        approvalVss: 60,
        startHostileCount: hostileIds.length,
        startAlliedCount: alliedIds.length,
        history: [],
      },
    };

    const refreshed = refreshBaseEffects(withSeraphine, {
      nation: onNationCfg,
      baseLife: DEFAULT_BASE_LIFE_CONFIG,
    });

    const hostileId = hostileIds[0];
    const alliedId = alliedIds[0];
    const hostileRows = refreshed.baseStates[hostileId].life?.effectRows ?? [];
    expect(hostileRows).toContainEqual({
      key: 'garrisonCapPlus',
      value: 1,
      src: 'doctrine:l2-seraphine',
    });
    expect(refreshed.baseStates[alliedId].life?.effectRows).toBeUndefined();

    const hostileLife = refreshed.baseStates[hostileId].life!;
    const alliedLife = refreshed.baseStates[alliedId].life!;
    const hostileMods = getBaseModifiers(
      { ...hostileLife, effects: hostileLife.effectRows },
      DEFAULT_BASE_LIFE_CONFIG
    );
    const alliedMods = getBaseModifiers(
      { ...alliedLife, effects: alliedLife.effectRows },
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(hostileMods.garrisonCapPlus).toBe(1);
    expect(alliedMods.garrisonCapPlus).toBe(0);
  });

  it('4) handles re-election, low-approval replacement, and maxTerms replacement with worldNews and refreshed doctrine rows', () => {
    const { pilot, alliedIds, hostileIds } = makeBaseLifePilot(4);
    const onNationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    onNationCfg.switches.enemyLeaders = true;
    onNationCfg.switches.policies = false;

    // Set hostile bases calm (score 75 -> ownerThreat 25 -> calm 75) so approval >= 50
    const calmBaseStates = { ...pilot.baseStates };
    for (const id of hostileIds) {
      calmBaseStates[id] = {
        ...calmBaseStates[id],
        life: { ...calmBaseStates[id].life!, score: 75 },
      };
    }

    // (a) Re-election at month 13 (termStartMonth 1, termsServed 1 < maxTerms 3)
    const reelectPilot: PilotAccount = {
      ...pilot,
      baseStates: calmBaseStates,
      enemyFaction: {
        name: 'Đế quốc Umbra',
        leaderId: 'l1-varnus',
        termStartMonth: 1,
        termsServed: 1,
        approval: 62,
        approvalVss: 50,
        startHostileCount: hostileIds.length,
        startAlliedCount: alliedIds.length,
        history: [],
      },
    };
    const reelectRes = runMonthlyEnemyFactionTick(
      reelectPilot,
      13,
      onNationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      mulberry32(101)
    );
    expect(reelectRes.pilot.enemyFaction?.leaderId).toBe('l1-varnus');
    expect(reelectRes.pilot.enemyFaction?.termsServed).toBe(2);
    expect(reelectRes.pilot.enemyFaction?.termStartMonth).toBe(13);
    expect(reelectRes.pilot.enemyFaction?.history).toEqual([
      {
        leaderId: 'l1-varnus',
        fromMonth: 1,
        toMonth: 13,
        reason: 'reelected',
      },
    ]);
    expect(reelectRes.news).toHaveLength(1);
    const reelectText = formatWorldNewsEntry(reelectRes.news[0], {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(reelectRes.news[0].params?.outcome).toBe('reelected');
    expect(reelectText).toContain('Đế quốc Umbra bầu Varnus Krell: sở trường');

    // (b) Replacement due to low approval (< 50)
    const stressedBaseStates = { ...pilot.baseStates };
    for (const id of hostileIds) {
      stressedBaseStates[id] = {
        ...stressedBaseStates[id],
        life: { ...stressedBaseStates[id].life!, score: 10 }, // ownerThreat = 90 -> calm = 10
      };
    }
    const replacePilot: PilotAccount = {
      ...pilot,
      baseStates: stressedBaseStates,
      enemyFaction: {
        name: 'Đế quốc Umbra',
        leaderId: 'l1-varnus',
        termStartMonth: 1,
        termsServed: 1,
        approval: 20,
        approvalVss: 50,
        startHostileCount: hostileIds.length + 5,
        startAlliedCount: alliedIds.length,
        history: [],
      },
    };
    const replaceRes = runMonthlyEnemyFactionTick(
      replacePilot,
      13,
      onNationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      () => 0 // deterministic first other leader: l2-seraphine
    );
    expect(replaceRes.leaderChanged).toBe(true);
    expect(replaceRes.pilot.enemyFaction?.leaderId).toBe('l2-seraphine');
    expect(replaceRes.pilot.enemyFaction?.termsServed).toBe(1);
    expect(replaceRes.pilot.enemyFaction?.termStartMonth).toBe(13);
    expect(replaceRes.pilot.enemyFaction?.startHostileCount).toBe(
      hostileIds.length
    );
    expect(replaceRes.pilot.enemyFaction?.history[0].reason).toBe('replaced');
    const replaceText = formatWorldNewsEntry(replaceRes.news[0], {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    const newLeaderName = getRosterById('l2-seraphine')!.name;
    expect(replaceRes.news[0].params?.outcome).toBe('replaced');
    expect(replaceText).toContain(
      `Đế quốc Umbra bầu ${newLeaderName}: sở trường`
    );
    // Doctrine rows refreshed onto hostile bases
    expect(
      replaceRes.pilot.baseStates[hostileIds[0]].life?.effectRows?.some(
        (r) => r.src === 'doctrine:l2-seraphine'
      )
    ).toBe(true);

    // (c) Replacement due to maxTerms (termsServed === 3 even with high approval)
    const maxTermsPilot: PilotAccount = {
      ...pilot,
      baseStates: calmBaseStates,
      enemyFaction: {
        name: 'Đế quốc Umbra',
        leaderId: 'l1-varnus',
        termStartMonth: 25,
        termsServed: 3,
        approval: 80,
        approvalVss: 50,
        startHostileCount: hostileIds.length,
        startAlliedCount: alliedIds.length,
        history: [],
      },
    };
    const maxTermsRes = runMonthlyEnemyFactionTick(
      maxTermsPilot,
      37,
      onNationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      () => 0
    );
    expect(maxTermsRes.leaderChanged).toBe(true);
    expect(maxTermsRes.pilot.enemyFaction?.leaderId).not.toBe('l1-varnus');
    expect(maxTermsRes.pilot.enemyFaction?.termsServed).toBe(1);
    expect(maxTermsRes.pilot.enemyFaction?.termStartMonth).toBe(37);
    expect(maxTermsRes.pilot.enemyFaction?.history[0].reason).toBe('max_terms');
  });

  it('5) Lòng dân formula yields 62 for calm 70, war 40, fund 80 on a fixture and computes approvalVss', () => {
    expect(
      computeApprovalScore(70, 40, 80, DEFAULT_NATION_CONFIG.enemy.weights)
    ).toBe(62);

    // Build a map fixture with exactly 4 hostile bases (startHostileCount = 5) at life.score = 70
    // ownerThreat = 100 - 70 = 30 -> calm = 70; war = 50 + 10*(4 - 5) = 40; fund = 100*4/5 = 80 -> approval = 62
    const { pilot } = makeBaseLifePilot(5);
    const nodes = getMapNodes();
    const baseStates = { ...pilot.baseStates };

    nodes.forEach((node, idx) => {
      const faction =
        idx < 4 ? 'hostile' : idx === 4 ? 'allied' : ('neutral' as const);
      baseStates[node.id] = {
        ...baseStates[node.id],
        faction,
        life: {
          ...baseStates[node.id].life!,
          score: faction === 'hostile' ? 70 : 20, // hostile ownerThreat = 30 (calm 70); allied ownerThreat = 20 (calm 80)
        },
      };
    });

    const fixturePilot: PilotAccount = {
      ...pilot,
      baseStates,
      nationFund: 25000, // 50% of 50000 fundHealthyAmount -> vssFund = 50
    };

    const res = computeFactionApprovals(
      fixturePilot,
      { startHostileCount: 5, startAlliedCount: 1 },
      DEFAULT_NATION_CONFIG
    );
    expect(res.enemy.calm).toBe(70);
    expect(res.enemy.war).toBe(40);
    expect(res.enemy.fund).toBe(80);
    expect(res.approval).toBe(62);

    // VSS: calm = 80, war = 50, fund = 50 -> 80*0.6 + 50*0.3 + 50*0.1 = 48 + 15 + 5 = 68
    expect(res.vss.calm).toBe(80);
    expect(res.vss.war).toBe(50);
    expect(res.vss.fund).toBe(50);
    expect(res.approvalVss).toBe(68);
  });
});
