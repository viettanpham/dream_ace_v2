import { describe, expect, it } from 'vitest';
import { SYS_EVENT_NATIONAL_SUPPORT_ID } from '../../data/events';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { PilotAccount } from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import {
  addBaseBuffEvent,
  BASE_BUFF_IDS,
  DEFAULT_BASE_BUFFS_CONFIG,
} from '../baseBuffs';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { DEFAULT_BASE_SIEGE_CONFIG, getBaseSiege } from '../baseSiege';
import {
  computeEnemyLeaderPolicies,
  runMonthlyEnemyFactionTick,
} from '../enemyFaction';
import { neighbours } from '../frontline';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';
import {
  applySetPolicySlot,
  computeAutoPosturePicks,
  getPolicyEffectSum,
} from '../nationPolicies';

function makePoliciesOnNationCfg() {
  const cfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
  cfg.switches.policies = true;
  cfg.switches.council = false;
  cfg.switches.enemyLeaders = true;
  return cfg;
}

describe('BR-14 national policies (2 groups, conflicts, stacking, posture auto, enemy profiles, migration)', () => {
  it('(a) picking phong_thu_chieu_sau while tong_tien_cong is active is refused conflict; tong_tien_cong + canh_gioi_bien_phong is allowed', () => {
    const fresh = createFreshCampaignState('BR14A', 'striker');
    const nationCfg = makePoliciesOnNationCfg();

    const step1 = applySetPolicySlot(
      fresh.pilot,
      'posture',
      0,
      'tong_tien_cong',
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(step1.ok).toBe(true);
    expect(step1.pilot!.nationPolicies?.slots.posture[0]).toBe('tong_tien_cong');

    const conflictAttempt = applySetPolicySlot(
      step1.pilot!,
      'posture',
      1,
      'phong_thu_chieu_sau',
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(conflictAttempt.ok).toBe(false);
    expect(conflictAttempt.reason).toBe('conflict');
    expect(conflictAttempt.conflictWith).toBe('tong_tien_cong');

    const allowedAttempt = applySetPolicySlot(
      step1.pilot!,
      'posture',
      1,
      'canh_gioi_bien_phong',
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(allowedAttempt.ok).toBe(true);
    expect(allowedAttempt.pilot!.nationPolicies?.slots.posture).toEqual([
      'tong_tien_cong',
      'canh_gioi_bien_phong',
    ]);
  });

  it('(b) two active rank multipliers x1.5 and x1.25 on Canh giac multiply to x1.875: loss (+3) -> +6', () => {
    const fresh = createFreshCampaignState('BR14B', 'striker');
    const nationCfg = makePoliciesOnNationCfg();
    const alliedId = Object.entries(fresh.pilot.baseStates).find(
      ([, bs]) => bs.faction === 'allied'
    )![0];

    // phong_thu_chieu_sau gives rankMult_canh_giac 150 (x1.5), canh_gioi_bien_phong gives 125 (x1.25)
    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationPolicies: {
        slots: {
          posture: ['phong_thu_chieu_sau', 'canh_gioi_bien_phong'],
          domestic: [null, null],
          manualPosture: [true, true],
          manualDomestic: [false, false],
        },
      },
    };

    const updated = addBaseBuffEvent(
      pilot,
      alliedId,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'lose',
        battleKind: 'defend',
      },
      10,
      DEFAULT_BASE_BUFFS_CONFIG,
      nationCfg
    );

    const canhGiacRank =
      updated.baseStates[alliedId].buffs?.[BASE_BUFF_IDS.CANH_GIAC]?.rank ?? 0;
    expect(canhGiacRank).toBe(6);
  });

  it('(c) auto posture picks phong_thu_chieu_sau when 2 own bases are besieged, and tong_tien_cong when an adjacent enemy base averages 40%', () => {
    const fresh = createFreshCampaignState('BR14C', 'striker');
    const nationCfg = makePoliciesOnNationCfg();
    const nodes = getMapNodes();

    // Ensure we have at least 2 allied bases for the 2-besieged test
    const baseStates = { ...fresh.pilot.baseStates };
    const alliedIds = Object.entries(baseStates)
      .filter(([, bs]) => bs.faction === 'allied')
      .map(([id]) => id);
    if (alliedIds.length < 2) {
      const candidate = nodes.find((n) => !alliedIds.includes(n.id))!;
      baseStates[candidate.id] = {
        ...baseStates[candidate.id],
        faction: 'allied',
      };
      alliedIds.push(candidate.id);
    }

    // Case 1: 2 own bases besieged -> phong_thu_chieu_sau first
    const besiegedPilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...baseStates,
        [alliedIds[0]]: {
          ...baseStates[alliedIds[0]],
          underAttack: true,
        },
        [alliedIds[1]]: {
          ...baseStates[alliedIds[1]],
          underAttack: true,
        },
      },
    };
    const besiegedRes = computeAutoPosturePicks(
      besiegedPilot,
      3,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      DEFAULT_BASE_SIEGE_CONFIG,
      'allied'
    );
    expect(besiegedRes.besiegedCount).toBeGreaterThanOrEqual(2);
    expect(besiegedRes.picks[0]).toBe('phong_thu_chieu_sau');

    // Case 2: 0 own bases besieged + adjacent enemy base at 40% avg(HP%, shield%) -> tong_tien_cong
    const cleanStates = { ...fresh.pilot.baseStates };
    for (const id of Object.keys(cleanStates)) {
      cleanStates[id] = {
        ...cleanStates[id],
        underAttack: false,
        lastAttackedMonth: 0,
      };
    }

    let adjHostileId: string | null = null;
    for (const aId of alliedIds) {
      for (const nId of neighbours(aId)) {
        if (cleanStates[nId]?.faction === 'hostile') {
          adjHostileId = nId;
          break;
        }
      }
      if (adjHostileId) break;
    }
    if (!adjHostileId) {
      // Force the first neighbour of alliedIds[0] to hostile
      const nId = neighbours(alliedIds[0])[0];
      cleanStates[nId] = { ...cleanStates[nId], faction: 'hostile' };
      adjHostileId = nId;
    }

    const adjNode = nodes.find((n) => n.id === adjHostileId);
    const fullSiege = getBaseSiege(
      cleanStates[adjHostileId],
      adjNode?.baseType ?? 'outpost',
      DEFAULT_BASE_SIEGE_CONFIG,
      DEFAULT_BASE_LIFE_CONFIG,
      undefined,
      adjNode?.baseTypeVariant
    );
    cleanStates[adjHostileId] = {
      ...cleanStates[adjHostileId],
      siegeHp: Math.round(fullSiege.maxHp * 0.4),
      siegeShield: Math.round(fullSiege.maxShield * 0.4),
      siegeMaxSnapshot: {
        hp: fullSiege.maxHp,
        shield: fullSiege.maxShield,
      },
    };

    const offensivePilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: cleanStates,
    };
    const offensiveRes = computeAutoPosturePicks(
      offensivePilot,
      5,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      DEFAULT_BASE_SIEGE_CONFIG,
      'allied'
    );
    expect(offensiveRes.besiegedCount).toBe(0);
    expect(offensiveRes.hasWeakAdjacentEnemy).toBe(true);
    expect(offensiveRes.picks[0]).toBe('tong_tien_cong');
  });

  it('(d) enemy L1 Varnus never picks phat_trien_hoa_binh, its tong_tien_cong effects are x1.25, and election news exists', () => {
    const fresh = createFreshCampaignState('BR14D', 'striker');
    const nationCfg = makePoliciesOnNationCfg();

    // Calm world (2+ calm months) so auto would normally consider phat_trien_hoa_binh
    const calmPilot: PilotAccount = {
      ...fresh.pilot,
      enemyFaction: {
        name: 'Đế quốc Umbra',
        leaderId: 'l1-varnus',
        termStartMonth: 1,
        termsServed: 1,
        approval: 80,
        approvalVss: 50,
        startHostileCount: 3,
        startAlliedCount: 3,
        history: [],
        policies: {
          posture: [null, null],
          domestic: [null, null],
          calmPostureMonths: 3,
        },
      },
    };

    const picked = computeEnemyLeaderPolicies(
      calmPilot,
      'l1-varnus',
      4,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      DEFAULT_BASE_SIEGE_CONFIG
    );
    expect(picked.posture).toContain('tong_tien_cong');
    expect(picked.posture).not.toContain('phat_trien_hoa_binh');
    expect(picked.posture).not.toContain('phong_thu_chieu_sau');
    expect(picked.domestic).not.toContain('mo_cua_nhap_cu');

    const pilotWithL1Policies: PilotAccount = {
      ...calmPilot,
      enemyFaction: {
        ...calmPilot.enemyFaction!,
        policies: {
          posture: ['tong_tien_cong', null],
          domestic: [null, null],
        },
      },
    };
    // tong_tien_cong base: atkPctAssault +5, siegeDealtPct +15 -> x1.25 = 6.25, 18.75
    expect(
      getPolicyEffectSum(
        pilotWithL1Policies,
        'hostile',
        'atkPctAssault',
        nationCfg
      )
    ).toBeCloseTo(6.25, 5);
    expect(
      getPolicyEffectSum(
        pilotWithL1Policies,
        'hostile',
        'siegeDealtPct',
        nationCfg
      )
    ).toBeCloseTo(18.75, 5);

    // Election news on re-election (public intelLevel 0 + specialty/never text)
    const reelectTick = runMonthlyEnemyFactionTick(
      calmPilot,
      1 + nationCfg.enemy.termMonths,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG
    );
    const electionNews = reelectTick.news.find((n) => n.kind === 'enemy_leader');
    expect(electionNews).toBeDefined();
    expect(electionNews!.params?.intelLevel).toBe(0);
    const formatted = formatWorldNewsEntry(electionNews!, {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(formatted).toContain('Đế quốc Umbra bầu');
    expect(formatted).toContain('sở trường');
    expect(formatted).toContain('không dùng');
  });

  it('(e) migration maps old 2 flat slots to domestic slots, removes securityDeltaPerUpdate, and renames monthly support event once', () => {
    const fresh = createFreshCampaignState('BR14E', 'striker');
    const legacyAdmin = {
      ...fresh.adminConfig,
      policiesV2Applied: false,
      nation: {
        ...cloneNationConfig(DEFAULT_NATION_CONFIG),
        policies: {
          postureSlots: 2,
          domesticSlots: 2,
          slots: 2,
          list: [
            {
              id: 'tong_dong_vien',
              nameVi: 'Tổng động viên',
              nameEn: 'Total Mobilization',
              effects: [{ key: 'recruitCostPct', value: -50 }],
            },
            {
              id: 'tang_cuong_tuan_tra',
              nameVi: 'Tăng cường tuần tra',
              nameEn: 'Expanded Patrols',
              effects: [
                { key: 'securityDeltaPerUpdate', value: -2 },
                { key: 'garrisonUpkeepPct', value: 15 },
              ],
            },
          ],
        },
      },
      events: (fresh.adminConfig.events ?? []).map((ev) =>
        ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
          ? { ...ev, nameVi: 'Hỗ trợ quốc gia', nameEn: 'National support' }
          : ev
      ),
    };

    const legacyPilot = {
      ...fresh.pilot,
      nationPolicies: {
        slots: ['tong_dong_vien', 'uu_tien_kinh_te'],
        manual: [true, false],
      },
    };

    const migrated = migrateSaveData(
      { pilot: legacyPilot, adminConfig: legacyAdmin },
      CURRENT_SAVE_VERSION
    );

    // Old 2 flat slots -> empty posture slots, domestic slots = old picks
    expect(migrated.pilot.nationPolicies?.slots.posture).toEqual([null, null]);
    expect(migrated.pilot.nationPolicies?.slots.domestic).toEqual([
      'tong_dong_vien',
      'uu_tien_kinh_te',
    ]);
    expect(migrated.pilot.nationPolicies?.slots.manualDomestic).toEqual([
      true,
      false,
    ]);

    // securityDeltaPerUpdate gone from tang_cuong_tuan_tra & 4 posture policies added
    const patrolPolicy = migrated.adminConfig.nation?.policies.list.find(
      (p) => p.id === 'tang_cuong_tuan_tra'
    );
    expect(patrolPolicy).toBeDefined();
    expect(
      patrolPolicy!.effects.some((e) => e.key === 'securityDeltaPerUpdate')
    ).toBe(false);
    expect(
      migrated.adminConfig.nation?.policies.list.some(
        (p) => p.id === 'tong_tien_cong'
      )
    ).toBe(true);
    expect(migrated.adminConfig.policiesV2Applied).toBe(true);

    // Monthly event renamed once
    const supportEv = (migrated.adminConfig.events ?? []).find(
      (ev) => ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
    );
    expect(supportEv?.nameVi).toBe('Trợ cấp quốc gia');
    expect(supportEv?.nameEn).toBe('National subsidy');

    // Subsequent Admin rename is preserved because policiesV2Applied is now true
    const adminEdited = {
      ...migrated.adminConfig,
      events: (migrated.adminConfig.events ?? []).map((ev) =>
        ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
          ? { ...ev, nameVi: 'Hỗ trợ quốc gia', nameEn: 'National support' }
          : ev
      ),
    };
    const migratedAgain = migrateSaveData(
      { pilot: migrated.pilot, adminConfig: adminEdited },
      CURRENT_SAVE_VERSION
    );
    const supportEvAfter = (migratedAgain.adminConfig.events ?? []).find(
      (ev) => ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
    );
    expect(supportEvAfter?.nameVi).toBe('Hỗ trợ quốc gia');
  });
});
