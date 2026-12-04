import { afterEach, describe, expect, it } from 'vitest';
import { getRosterById } from '../../data/characterRoster';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import { translate } from '../../i18n';
import type { PilotAccount } from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  describeIntel,
  enemyManagerBaseEffectProvider,
  getEnemyIntelLevel,
  getEnemyLeaderIntel,
  getHostileBaseManagerSeats,
  getHostileBaseManagers,
  syncEnemyManagers,
} from '../enemyFaction';
import { isContested, isVisible, neighbours } from '../frontline';
import { generateMapPack } from '../mapGenerator';
import { advanceCampaignMonth, applyBattleBaseConsequences } from '../mapWorld';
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
  const fresh = createFreshCampaignState('Foe1bPilot', 'striker', mulberry32(seed));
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
  const alliedIds: string[] = [];
  const hostileIds: string[] = [];
  for (const node of getMapNodes()) {
    const faction = withLife.baseStates[node.id]?.faction ?? node.initialFaction;
    if (faction === 'allied') alliedIds.push(node.id);
    if (faction === 'hostile') hostileIds.push(node.id);
  }
  return { pilot: withLife, alliedIds, hostileIds };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('FOE-1b — Enemy base managers & intel level helpers', () => {
  it('1) seats are filled with enemy managers only on hostile bases and never exceed seatsByTier', () => {
    const { pilot, alliedIds, hostileIds } = makeBaseLifePilot(11);
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.enemyManagers = true;

    const tick1 = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      nationCfg
    );
    const tick1Repeat = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      nationCfg
    );
    expect(tick1.pilot.enemyManagers).toBeDefined();
    expect(tick1.pilot.enemyManagers).toEqual(tick1Repeat.pilot.enemyManagers);

    const byId = tick1.pilot.enemyManagers!.byId;
    expect(Object.keys(byId)).toHaveLength(20);
    for (const id of Object.keys(byId)) {
      expect(getRosterById(id)?.group).toBe('enemy_manager');
    }

    for (const alliedId of alliedIds) {
      expect(getHostileBaseManagers(tick1.pilot, alliedId)).toEqual([]);
      expect(
        enemyManagerBaseEffectProvider(tick1.pilot, alliedId, {
          nation: nationCfg,
        })
      ).toEqual([]);
    }

    let totalSeated = 0;
    for (const hostileId of hostileIds) {
      const seated = getHostileBaseManagers(tick1.pilot, hostileId);
      const cap = getHostileBaseManagerSeats(
        tick1.pilot,
        hostileId,
        nationCfg,
        DEFAULT_BASE_LIFE_CONFIG
      );
      expect(seated.length).toBeLessThanOrEqual(cap);
      totalSeated += seated.length;
      if (seated.length > 0) {
        const rows = enemyManagerBaseEffectProvider(tick1.pilot, hostileId, {
          nation: nationCfg,
        });
        expect(rows.length).toBeGreaterThan(0);
        expect(rows[0].src.startsWith('enemyManager:E')).toBe(true);
        const cachedRows =
          tick1.pilot.baseStates[hostileId].life?.effectRows ?? [];
        expect(cachedRows.some((r) => r.src === rows[0].src)).toBe(true);
      }
    }
    expect(totalSeated).toBeGreaterThan(0);
    expect(totalSeated).toBeLessThanOrEqual(20);
  });

  it('2) a captured base frees its manager and the free pool refills another base next tick', () => {
    const pack = generateMapPack({ nodeCount: 20, seed: 'POOL_SEED' });
    setActiveMapPack(pack);
    const { pilot, hostileIds } = makeBaseLifePilot(22);
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.enemyManagers = true;
    // Set 3 seats per tier on a 20-node map so total hostile demand > 20
    nationCfg.managers.seatsByTier = [3, 3, 3, 3, 3];

    const initialFill = syncEnemyManagers(
      pilot,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      'POOL_SEED'
    );
    const filledPilot = initialFill.pilot;

    // Pick a contested hostile base that has at least 1 enemy manager seated
    const targetSectorId = hostileIds.find(
      (id) =>
        isContested(filledPilot, id) &&
        getHostileBaseManagers(filledPilot, id).length > 0
    )!;
    expect(targetSectorId).toBeDefined();
    const seatedBeforeCapture = getHostileBaseManagers(filledPilot, targetSectorId);
    expect(seatedBeforeCapture.length).toBeGreaterThan(0);

    // Find another hostile base with open capacity (< 3) waiting for free pool
    const waitingHostileId = hostileIds.find(
      (id) =>
        id !== targetSectorId &&
        getHostileBaseManagers(filledPilot, id).length < 3
    )!;
    expect(waitingHostileId).toBeDefined();
    const waitingBefore = getHostileBaseManagers(filledPilot, waitingHostileId);

    // Break siege pool on target base so it becomes allied
    const preCapturePilot: PilotAccount = {
      ...filledPilot,
      baseStates: {
        ...filledPilot.baseStates,
        [targetSectorId]: {
          ...filledPilot.baseStates[targetSectorId],
          siegeShield: 0,
          siegeHp: 1,
        },
      },
    };
    const captureRes = applyBattleBaseConsequences(
      preCapturePilot,
      targetSectorId,
      true,
      'assault',
      undefined,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(captureRes.capturedFreshly).toBe(true);
    expect(captureRes.pilot.baseStates[targetSectorId].faction).toBe('allied');

    // Freed back to null immediately without refilling waitingHostileId yet
    for (const id of seatedBeforeCapture) {
      expect(captureRes.pilot.enemyManagers?.byId[id]).toBeNull();
    }
    expect(getHostileBaseManagers(captureRes.pilot, targetSectorId)).toEqual([]);
    expect(getHostileBaseManagers(captureRes.pilot, waitingHostileId)).toEqual(
      waitingBefore
    );

    // Withdraw news logged since contested hostile base had intel >= 1
    const withdrawEntries = (captureRes.pilot.worldNews ?? []).filter(
      (n) => n.kind === 'managers' && n.params?.type === 'enemy_withdraw'
    );
    expect(withdrawEntries.length).toBe(seatedBeforeCapture.length);
    const formatted = formatWorldNewsEntry(withdrawEntries[0], {
      lang: 'vi',
      t: (k, p) => translate('vi', k, p),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(formatted).toContain('Trưởng căn cứ địch');
    expect(formatted).toContain('rút khỏi');

    // Next month tick: freed pool refills waiting hostile base(s)
    const nextTick = advanceCampaignMonth(
      captureRes.pilot,
      10,
      undefined,
      undefined,
      mulberry32(88),
      DEFAULT_BASE_LIFE_CONFIG,
      nationCfg
    );
    const waitingAfter = getHostileBaseManagers(nextTick.pilot, waitingHostileId);
    expect(waitingAfter.length).toBeGreaterThan(waitingBefore.length);
    expect(
      seatedBeforeCapture.some(
        (id) => nextTick.pilot.enemyManagers?.byId[id] !== null
      )
    ).toBe(true);
  });

  it('3) getEnemyIntelLevel returns 0-3 on a fixture (hidden, visible, neighbour, intelUntil) plus leader & describeIntel', () => {
    const { pilot, alliedIds, hostileIds } = makeBaseLifePilot(33);
    const alliedId = alliedIds[0];

    const neighbourHostileId = hostileIds.find((id) =>
      neighbours(id).some((nid) => alliedIds.includes(nid))
    )!;
    const remoteHostileIds = hostileIds.filter(
      (id) => !neighbours(id).some((nid) => alliedIds.includes(nid))
    );
    expect(remoteHostileIds.length).toBeGreaterThanOrEqual(2);
    const hiddenId = remoteHostileIds[0];
    const visibleRemoteId = remoteHostileIds[1];
    const reconId = remoteHostileIds[2] ?? visibleRemoteId;

    const fixturePilot: PilotAccount = {
      ...pilot,
      unlockedSectorIds: [alliedId, visibleRemoteId, reconId],
      worldClock: { ...pilot.worldClock, worldDay: 40 },
      baseStates: {
        ...pilot.baseStates,
        [reconId]: {
          ...pilot.baseStates[reconId],
          life: {
            ...pilot.baseStates[reconId].life!,
            intelUntil: 50,
          },
        },
      },
    };

    expect(isVisible(fixturePilot, hiddenId)).toBe(false);
    expect(getEnemyIntelLevel(fixturePilot, hiddenId)).toBe(0);
    expect(getEnemyIntelLevel(fixturePilot, visibleRemoteId)).toBe(1);
    expect(getEnemyIntelLevel(fixturePilot, neighbourHostileId)).toBe(2);
    expect(getEnemyIntelLevel(fixturePilot, reconId)).toBe(3);
    expect(getEnemyIntelLevel(fixturePilot, alliedId)).toBe(3);
    expect(getEnemyLeaderIntel(fixturePilot)).toBe(3);

    expect(describeIntel(0, 'manager')).toEqual({
      showName: false,
      showTitle: false,
      showPortrait: false,
      showEffects: false,
      showStats: false,
      showOrigin: false,
      showQuote: false,
      showApproval: false,
      showTermLeft: false,
    });
    expect(describeIntel(1, 'manager').showName).toBe(true);
    expect(describeIntel(1, 'manager').showTitle).toBe(true);
    expect(describeIntel(1, 'manager').showPortrait).toBe(false);
    expect(describeIntel(2, 'manager').showPortrait).toBe(true);
    expect(describeIntel(2, 'manager').showEffects).toBe(true);
    expect(describeIntel(2, 'manager').showStats).toBe(false);
    expect(describeIntel(3, 'manager')).toMatchObject({
      showStats: true,
      showOrigin: true,
      showQuote: true,
      showApproval: false,
      showTermLeft: false,
    });
    expect(describeIntel(3, 'leader')).toMatchObject({
      showStats: true,
      showOrigin: true,
      showQuote: true,
      showApproval: true,
      showTermLeft: true,
    });
  });

  it('4) switch off -> pilot unchanged and no provider rows', () => {
    const fresh = createFreshCampaignState('OffEnemyMgr', 'striker', mulberry32(44));
    const offNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    expect(offNation.switches.enemyManagers).toBe(false);

    const tickNoNation = advanceCampaignMonth(
      fresh.pilot,
      10,
      fresh.adminConfig.baseSiege,
      fresh.adminConfig.monthlyEconomy,
      mulberry32(55),
      DEFAULT_BASE_LIFE_CONFIG,
      undefined
    );
    const tickOffNation = advanceCampaignMonth(
      fresh.pilot,
      10,
      fresh.adminConfig.baseSiege,
      fresh.adminConfig.monthlyEconomy,
      mulberry32(55),
      DEFAULT_BASE_LIFE_CONFIG,
      offNation
    );
    expect(tickOffNation.pilot).toEqual(tickNoNation.pilot);
    expect(tickOffNation.pilot.enemyManagers).toBeUndefined();

    const hostileId = getMapNodes().find((n) => n.initialFaction === 'hostile')!.id;
    const syncOff = syncEnemyManagers(fresh.pilot, offNation, DEFAULT_BASE_LIFE_CONFIG);
    expect(syncOff.changed).toBe(false);
    expect(syncOff.pilot).toBe(fresh.pilot);

    const withFakeAssigned: PilotAccount = {
      ...fresh.pilot,
      enemyManagers: {
        byId: { 'e01-garrick': hostileId },
      },
    };
    expect(
      enemyManagerBaseEffectProvider(withFakeAssigned, hostileId, {
        nation: offNation,
      })
    ).toEqual([]);

    // Old save migration preserves undefined enemyManagers & normalizes valid ones
    const migMissing = migrateSaveData(
      { pilot: fresh.pilot, adminConfig: fresh.adminConfig },
      CURRENT_SAVE_VERSION
    );
    expect(migMissing.pilot.enemyManagers).toBeUndefined();
  });
});
