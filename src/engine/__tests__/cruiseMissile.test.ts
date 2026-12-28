import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, BaseLifeState, PilotAccount } from '../../types/game';
import { getBaseSiege } from '../baseSiege';
import {
  canLaunchCruiseMissile,
  fireCruiseMissile,
  getCruiseMissileCooldownDays,
  getCruiseTargets,
  runDailyCruiseMissileAutoFire,
} from '../cruiseMissile';
import { getHopDistance } from '../frontline';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { translate } from '../../i18n';

function makeBaseLife(
  overrides: Partial<BaseLifeState> = {}
): BaseLifeState {
  return {
    tier: 3,
    pop: 1000,
    garrison: {
      ready: 20,
      damagedUntil: [],
    },
    support: {
      ready: 0,
      damagedUntil: [],
    },
    supply: 100,
    score: 80,
    traits: [],
    fund: 50000,
    nmStock: 20000,
    lastUpdateDay: 0,
    buildings: [],
    ...overrides,
  };
}

function findPairAtDistance(
  minHops: number,
  maxHops: number,
  targetFilter?: (n: ReturnType<typeof getMapNodes>[number]) => boolean
): { from: ReturnType<typeof getMapNodes>[number]; to: ReturnType<typeof getMapNodes>[number]; hops: number } {
  const nodes = getMapNodes();
  for (const a of nodes) {
    for (const b of nodes) {
      if (a.id === b.id) continue;
      if (targetFilter && !targetFilter(b)) continue;
      const hops = getHopDistance(a.id, b.id);
      if (hops >= minHops && hops <= maxHops) {
        return { from: a, to: b, hops };
      }
    }
  }
  throw new Error(`No sector pair within ${minHops}..${maxHops} hops`);
}

function setBaseForTest(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile',
  lifeOverrides: Partial<BaseLifeState>,
  siegeOverrides?: { siegeShield?: number; siegeHp?: number; underAttack?: boolean }
): PilotAccount {
  const prev = pilot.baseStates[sectorId];
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...(prev ?? {
          faction,
          status: 'operational',
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
        }),
        faction,
        status: 'operational',
        ...(siegeOverrides ?? {}),
        life: makeBaseLife(lifeOverrides),
      },
    },
  };
}

describe('P2K PART C — Cruise Missile (ten_lua_hanh_trinh)', () => {
  it('1) shield then HP maths: deals dmgPctPerBac * b % of (maxHp + maxShield), hitting shield first then spilling to HP', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const fresh = createFreshCampaignState('Pilot', 'striker');
    const { from, to } = findPairAtDistance(1, 2, (n) => n.baseType !== 'capital');

    // ten_lua_hanh_trinh L9 => bac 3 => dmgPct = 3 * 3 = 9%, NM cost = 2000 * 3 = 6000
    let pilot = setBaseForTest(fresh.pilot, from.id, 'allied', {
      nmStock: 10000,
      buildings: [{ id: 'ten_lua_hanh_trinh', level: 9, doneDay: 0 }],
    });
    pilot = setBaseForTest(pilot, to.id, 'hostile', {
      buildings: [],
    });

    const siegeFull = getBaseSiege(
      pilot.baseStates[to.id],
      to.baseType,
      admin.baseSiege,
      admin.baseLife,
      admin.baseTypes,
      to.baseTypeVariant
    );
    const expectedDmg = Math.round((siegeFull.maxHp + siegeFull.maxShield) * 0.09);
    // Give target small remaining shield so damage breaks shield and spills into HP
    const smallShield = Math.max(1, Math.floor(expectedDmg / 3));
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [to.id]: {
          ...pilot.baseStates[to.id],
          siegeShield: smallShield,
          siegeHp: siegeFull.maxHp,
          siegeMaxSnapshot: { hp: siegeFull.maxHp, shield: siegeFull.maxShield },
        },
      },
    };

    const res = fireCruiseMissile(pilot, from.id, to.id, 10, admin, {
      rng: () => 0.99,
      requireAllied: true,
    });
    expect(res.ok).toBe(true);
    expect(res.intercepted).toBe(false);
    expect(res.nmSpent).toBe(6000);
    expect(res.pilot.baseStates[from.id].life?.nmStock).toBe(4000);
    expect(res.shieldDmg).toBe(smallShield);
    expect(res.hpDmg).toBe(expectedDmg - smallShield);
    expect(res.pilot.baseStates[to.id].siegeShield).toBe(0);
    expect(res.pilot.baseStates[to.id].siegeHp).toBe(
      siegeFull.maxHp - (expectedDmg - smallShield)
    );
    // Never captures
    expect(res.pilot.baseStates[to.id].faction).toBe('hostile');
  });

  it('2) cooldown is 40 days at L12; refuses not_ready during cooldown, not_enough_nm when NM is short, and out_of_range beyond rangeHops', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const fresh = createFreshCampaignState('Pilot', 'striker');
    expect(getCruiseMissileCooldownDays(12, admin.cruiseMissile)).toBe(40);

    const nodes = getMapNodes();
    let from = nodes[0];
    let to = nodes[1];
    let farNode = nodes[2];
    let foundTriple = false;
    for (const a of nodes) {
      const near = nodes.find(
        (b) =>
          b.id !== a.id &&
          b.baseType !== 'capital' &&
          getHopDistance(a.id, b.id) >= 1 &&
          getHopDistance(a.id, b.id) <= 2
      );
      const far = nodes.find(
        (c) => c.id !== a.id && getHopDistance(a.id, c.id) > 2
      );
      if (near && far) {
        from = a;
        to = near;
        farNode = far;
        foundTriple = true;
        break;
      }
    }
    expect(foundTriple).toBe(true);

    // L12 => bac 4 => NM cost = 2000 * 4 = 8000
    let pilot = setBaseForTest(fresh.pilot, from.id, 'allied', {
      nmStock: 7999,
      buildings: [{ id: 'ten_lua_hanh_trinh', level: 12, doneDay: 0 }],
    });
    pilot = setBaseForTest(pilot, to.id, 'hostile', { buildings: [] });
    pilot = setBaseForTest(pilot, farNode.id, 'hostile', { buildings: [] });

    // Not enough NM => no shot
    const noNm = fireCruiseMissile(pilot, from.id, to.id, 50, admin, {
      rng: () => 0.99,
    });
    expect(noNm.ok).toBe(false);
    expect(noNm.reason).toBe('not_enough_nm');
    expect(noNm.pilot.baseStates[from.id].life?.nmStock).toBe(7999);

    // Give enough NM, check out_of_range
    pilot = setBaseForTest(pilot, from.id, 'allied', {
      nmStock: 20000,
      buildings: [{ id: 'ten_lua_hanh_trinh', level: 12, doneDay: 0 }],
    });
    const farCheck = canLaunchCruiseMissile(pilot, from.id, farNode.id, 50, admin);
    expect(farCheck.ok).toBe(false);
    expect(farCheck.reason).toBe('out_of_range');

    // Valid shot on day 50 => nextReadyDay = 50 + 40 = 90
    const shot = fireCruiseMissile(pilot, from.id, to.id, 50, admin, {
      rng: () => 0.99,
    });
    expect(shot.ok).toBe(true);
    expect(shot.nextReadyDay).toBe(90);
    expect(shot.pilot.baseStates[from.id].life?.cruiseReadyDay).toBe(90);

    // Day 89 => not_ready
    const tooEarly = canLaunchCruiseMissile(shot.pilot, from.id, to.id, 89, admin);
    expect(tooEarly.ok).toBe(false);
    expect(tooEarly.reason).toBe('not_ready');
    expect(tooEarly.remainingDays).toBe(1);

    // Day 90 => ready again
    const readyAgain = canLaunchCruiseMissile(shot.pilot, from.id, to.id, 90, admin);
    expect(readyAgain.ok).toBe(true);
  });

  it('3) AA interception spends NM and sets cooldown with 0 damage; capital home base respects 10% HP floor (never captures)', () => {
    const admin: AdminConfig = {
      ...createDefaultAdminConfig(),
      cruiseMissile: {
        ...createDefaultAdminConfig().cruiseMissile!,
        dmgPctPerBac: 25, // huge damage to test floor
      },
    };
    const fresh = createFreshCampaignState('Pilot', 'striker');
    const { from, to: capital } = findPairAtDistance(
      1,
      2,
      (n) => n.baseType === 'capital'
    );

    // Target capital has be_ten_lua_phong_khong L9 (bac 3 => 30% intercept)
    let pilot = setBaseForTest(fresh.pilot, from.id, 'hostile', {
      nmStock: 20000,
      buildings: [{ id: 'ten_lua_hanh_trinh', level: 12, doneDay: 0 }],
    });
    pilot = setBaseForTest(pilot, capital.id, 'allied', {
      buildings: [{ id: 'be_ten_lua_phong_khong', level: 9, doneDay: 0 }],
    });

    const siegeBefore = getBaseSiege(
      pilot.baseStates[capital.id],
      capital.baseType,
      admin.baseSiege,
      admin.baseLife,
      admin.baseTypes,
      capital.baseTypeVariant
    );
    // Low HP near floor + 0 shield
    const hpFloor = Math.max(1, Math.ceil(siegeBefore.maxHp * 0.1));
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [capital.id]: {
          ...pilot.baseStates[capital.id],
          siegeShield: 0,
          siegeHp: hpFloor + 50,
          siegeMaxSnapshot: { hp: siegeBefore.maxHp, shield: siegeBefore.maxShield },
        },
      },
    };

    // Roll 0.1 (< 0.30) => intercepted! NM spent & cooldown set, 0 damage
    const interceptedRes = fireCruiseMissile(pilot, from.id, capital.id, 20, admin, {
      rng: () => 0.1,
    });
    expect(interceptedRes.ok).toBe(true);
    expect(interceptedRes.intercepted).toBe(true);
    expect(interceptedRes.interceptChancePct).toBe(30);
    expect(interceptedRes.nmSpent).toBe(8000);
    expect(interceptedRes.shieldDmg).toBe(0);
    expect(interceptedRes.hpDmg).toBe(0);
    expect(interceptedRes.pilot.baseStates[from.id].life?.nmStock).toBe(12000);
    expect(interceptedRes.pilot.baseStates[from.id].life?.cruiseReadyDay).toBe(60);
    expect(interceptedRes.pilot.baseStates[capital.id].siegeHp).toBe(hpFloor + 50);

    // Roll 0.9 (>= 0.30) on day 60 => hits, clamped to 10% home floor, never captures
    const hitRes = fireCruiseMissile(
      interceptedRes.pilot,
      from.id,
      capital.id,
      60,
      admin,
      { rng: () => 0.9 }
    );
    expect(hitRes.ok).toBe(true);
    expect(hitRes.intercepted).toBe(false);
    expect(hitRes.pilot.baseStates[capital.id].siegeHp).toBe(hpFloor);
    expect(hitRes.pilot.baseStates[capital.id].faction).toBe('allied');
  });

  it('4) enemy daily auto-fire prioritizes besieged allied base (else lowest HP%) and emits formatted cruise_missile world news', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const fresh = createFreshCampaignState('Pilot', 'striker');

    // Find a node that has at least 2 neighbors within 2 hops
    const nodes = getMapNodes();
    let enemyNode = nodes[0];
    let allyA = nodes[1];
    let allyB = nodes[2];
    for (const candidate of nodes) {
      const near = nodes.filter(
        (n) =>
          n.id !== candidate.id &&
          n.baseType !== 'capital' &&
          getHopDistance(candidate.id, n.id) <= 2
      );
      if (near.length >= 2) {
        enemyNode = candidate;
        allyA = near[0];
        allyB = near[1];
        break;
      }
    }

    // Set all bases neutral except enemyNode (hostile), allyA (allied, low HP, not besieged), allyB (allied, besieged)
    let pilot: PilotAccount = {
      ...fresh.pilot,
      worldNews: [],
      baseStates: Object.fromEntries(
        Object.entries(fresh.pilot.baseStates).map(([id, bs]) => [
          id,
          { ...bs, faction: 'neutral' as const },
        ])
      ),
    };
    pilot = setBaseForTest(pilot, enemyNode.id, 'hostile', {
      nmStock: 20000,
      buildings: [{ id: 'ten_lua_hanh_trinh', level: 6, doneDay: 0 }],
    });
    pilot = setBaseForTest(
      pilot,
      allyA.id,
      'allied',
      { buildings: [] },
      { siegeShield: 0, siegeHp: 100, underAttack: false }
    );
    pilot = setBaseForTest(
      pilot,
      allyB.id,
      'allied',
      { buildings: [] },
      { siegeShield: 500, siegeHp: 500, underAttack: true }
    );

    const targets = getCruiseTargets(pilot, enemyNode.id, admin);
    expect(targets.length).toBe(2);
    expect(targets[0].sectorId).toBe(allyB.id); // besieged prioritized over lower-HP non-besieged

    const autoRes = runDailyCruiseMissileAutoFire(pilot, 30, admin, {
      rng: () => 0.99,
    });
    expect(autoRes.firedCount).toBe(1);
    expect(autoRes.news.length).toBe(1);
    expect(autoRes.news[0].kind).toBe('cruise_missile');
    expect(autoRes.news[0].sectorId).toBe(enemyNode.id);
    expect(autoRes.news[0].otherId).toBe(allyB.id);
    expect(autoRes.pilot.worldNews?.some((n) => n.kind === 'cruise_missile')).toBe(
      true
    );

    // News formats cleanly in both vi and en
    const bands: [] = [];
    const viLine = formatWorldNewsEntry(autoRes.news[0], {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands,
      worldTime: admin.worldTime,
    });
    const enLine = formatWorldNewsEntry(autoRes.news[0], {
      lang: 'en',
      t: (key, params) => translate('en', key, params),
      bands,
      worldTime: admin.worldTime,
    });
    expect(viLine).toContain('Tên lửa hành trình');
    expect(enLine).toContain('Cruise missile');
  });
});
