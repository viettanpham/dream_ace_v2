import { describe, expect, it } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { CouncilPolicyPayload, PilotAccount } from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { refreshBaseEffects } from '../baseEffects';
import { advanceBaseLifeToDay } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { advanceCampaignMonth } from '../mapWorld';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';
import { resolveInboxItem } from '../nationInbox';
import {
  applySetPolicySlot,
  applySetPolicySlotAuto,
  policyBaseEffectProvider,
  runMonthlyPoliciesTick,
} from '../nationPolicies';

function makeAllOffNationConfig() {
  const cfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
  cfg.switches = {
    managers: false,
    hr: false,
    subsidyInbox: false,
    withdraw: false,
    policies: false,
    council: false,
    enemyLeaders: false,
    enemyManagers: false,
    battleFund: false,
    wpExchange: false,
    intelMerchant: false,
  };
  return cfg;
}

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

function makePolicyPilot(
  seed: number,
  opts: {
    alliedCount?: number;
    raidsActive?: number;
    securityScore?: number;
    pop?: number;
    worldDay?: number;
  }
): {
  pilot: PilotAccount;
  alliedIds: string[];
  hostileId: string;
  lifeCfg: ReturnType<typeof cloneBaseLifeConfig>;
} {
  const fresh = createFreshCampaignState('Nat5Pilot', 'striker', mulberry32(seed));
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.life = true;
  lifeCfg.switches.economy = false;
  lifeCfg.switches.clashes = false;
  lifeCfg.switches.traits = false;
  lifeCfg.switches.buildings = false;

  const nodes = getMapNodes();
  const alliedTarget = opts.alliedCount ?? 2;
  const raidsTarget = opts.raidsActive ?? 0;
  const alliedIds: string[] = [];
  let hostileId = '';

  const nextBaseStates = { ...fresh.pilot.baseStates };
  for (const n of nodes) {
    if (alliedIds.length < alliedTarget) {
      alliedIds.push(n.id);
      const underAttack = alliedIds.length <= raidsTarget;
      nextBaseStates[n.id] = {
        ...nextBaseStates[n.id],
        faction: 'allied',
        status: 'operational',
        underAttack,
        attackCountdownMonths: underAttack ? 2 : 0,
        life: {
          score: opts.securityScore ?? 30,
          pop: opts.pop ?? 3000,
          supply: 80,
          fund: 5000,
          tier: 2,
          traits: [],
          buildings: [],
          garrison: { ready: 4, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          lastUpdateDay: opts.worldDay ?? 10,
        },
      };
    } else {
      if (!hostileId) hostileId = n.id;
      nextBaseStates[n.id] = {
        ...nextBaseStates[n.id],
        faction: 'hostile',
        status: 'operational',
        underAttack: false,
        life: {
          score: 40,
          pop: 2000,
          supply: 80,
          fund: 5000,
          tier: 2,
          traits: [],
          buildings: [],
          garrison: { ready: 4, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          lastUpdateDay: opts.worldDay ?? 10,
        },
      };
    }
  }

  const pilot: PilotAccount = {
    ...fresh.pilot,
    campaignMonth: 1,
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay: opts.worldDay ?? 10,
      lastSimDay: opts.worldDay ?? 10,
    },
    baseStates: nextBaseStates,
  };

  return { pilot, alliedIds, hostileId, lifeCfg };
}

describe('TASK NAT-5 — National policies & council proposals', () => {
  it('1) switch OFF emits no effect rows, keeps month tick identical for a fixed seed, and skips unknown policy IDs', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);

    const { pilot, alliedIds, hostileId, lifeCfg } = makePolicyPilot(1, {
      alliedCount: 2,
      raidsActive: 2,
      securityScore: 60,
    });
    const withPolicies: PilotAccount = {
      ...pilot,
      nationPolicies: {
        slots: {
          posture: [null, null],
          domestic: ['tong_dong_vien', 'removed_unknown_policy'],
          manualPosture: [false, false],
          manualDomestic: [false, false],
        },
      },
    };

    // Switch OFF -> provider returns [] and refreshBaseEffects leaves effectRows empty
    const offNationCfg = makeAllOffNationConfig();
    expect(offNationCfg.switches.policies).toBe(false);
    expect(
      policyBaseEffectProvider(withPolicies, alliedIds[0], {
        nation: offNationCfg,
      })
    ).toEqual([]);
    const refreshedOff = refreshBaseEffects(withPolicies, {
      nation: offNationCfg,
      baseLife: lifeCfg,
    });
    expect(refreshedOff.baseStates[alliedIds[0]].life?.effectRows).toBeUndefined();

    // All switches OFF -> deterministic month tick for fixed seed
    const baseFresh = createFreshCampaignState('OffSeed', 'striker', mulberry32(7));
    const offA = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      offNationCfg
    );
    const offB = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      offNationCfg
    );
    expect(offB.pilot).toEqual(offA.pilot);
    expect(offB.pilot.nationPolicies).toBeUndefined();

    // Switch ON -> known policy rows applied to allied only; unknown/removed policy skipped
    const onNationCfg = makeAllOffNationConfig();
    onNationCfg.switches.policies = true;
    const rowsAllied = policyBaseEffectProvider(withPolicies, alliedIds[0], {
      nation: onNationCfg,
    });
    expect(rowsAllied).toEqual([
      { key: 'recruitCostPct', value: -50, src: 'policy:tong_dong_vien' },
      { key: 'incomePct', value: -10, src: 'policy:tong_dong_vien' },
      { key: 'rankMult_canh_giac', value: 150, src: 'policy:tong_dong_vien' },
      { key: 'rankMult_hau_thuan', value: 150, src: 'policy:tong_dong_vien' },
      { key: 'commitBudgetDelta', value: 20, src: 'policy:tong_dong_vien' },
    ]);
    expect(
      policyBaseEffectProvider(withPolicies, hostileId, { nation: onNationCfg })
    ).toEqual([]);
  });

  it('2) 2 raids active picks Tổng động viên automatically and feeds policy effect rows to all allied bases', () => {
    const { pilot, alliedIds, hostileId, lifeCfg } = makePolicyPilot(2, {
      alliedCount: 2,
      raidsActive: 2,
      securityScore: 30, // avg < 55, so raidsActive >= 2 triggers Tổng động viên
      pop: 4500, // low free pop room
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.policies = true;
    nationCfg.switches.council = false;

    const res = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(202),
      lifeCfg,
      nationCfg
    );

    expect(res.pilot.nationPolicies?.slots.domestic[0]).toBe('tong_dong_vien');
    for (const id of alliedIds) {
      expect(
        res.pilot.baseStates[id].life?.effectRows?.some(
          (r) => r.src === 'policy:tong_dong_vien' && r.key === 'recruitCostPct'
        )
      ).toBe(true);
    }
    expect(res.pilot.baseStates[hostileId].life?.effectRows).toBeUndefined();

    // Save v16 migration preserves nationPolicies
    const migrated = migrateSaveData(
      {
        pilot: res.pilot,
        adminConfig: {
          ...createFreshCampaignState('Mig', 'striker').adminConfig,
          nation: nationCfg,
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.nationPolicies).toEqual(res.pilot.nationPolicies);
  });

  it('3) a manual slot is never changed by the auto pick until switched back to auto', () => {
    const { pilot, lifeCfg } = makePolicyPilot(3, {
      alliedCount: 2,
      raidsActive: 2,
      securityScore: 65, // wants tong_dong_vien + tang_cuong_tuan_tra
      pop: 4500,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.policies = true;
    nationCfg.switches.council = false;

    // Commander locks slot 0 to 'uu_tien_kinh_te'
    const setRes = applySetPolicySlot(
      pilot,
      0,
      'uu_tien_kinh_te',
      nationCfg,
      lifeCfg
    );
    expect(setRes.ok).toBe(true);
    expect(setRes.pilot!.nationPolicies?.slots.domestic[0]).toBe('uu_tien_kinh_te');
    expect(setRes.pilot!.nationPolicies?.slots.manualDomestic[0]).toBe(true);

    // Month tick: slot 0 stays 'uu_tien_kinh_te', slot 1 (non-manual) receives 'tong_dong_vien'
    const afterTick1 = runMonthlyPoliciesTick(
      setRes.pilot!,
      2,
      nationCfg,
      lifeCfg,
      mulberry32(301)
    );
    expect(afterTick1.pilot.nationPolicies?.slots.domestic[0]).toBe('uu_tien_kinh_te');
    expect(afterTick1.pilot.nationPolicies?.slots.manualDomestic[0]).toBe(true);
    expect(afterTick1.pilot.nationPolicies?.slots.domestic[1]).toBe('tong_dong_vien');

    // Return slot 0 to auto -> next tick replaces slot 0 with 'tong_dong_vien' and slot 1 with 'tang_cuong_tuan_tra'
    const autoRes = applySetPolicySlotAuto(afterTick1.pilot, 0, nationCfg);
    expect(autoRes.ok).toBe(true);
    expect(autoRes.pilot!.nationPolicies?.slots.manualDomestic[0]).toBe(false);

    const afterTick2 = runMonthlyPoliciesTick(
      autoRes.pilot!,
      3,
      nationCfg,
      lifeCfg,
      mulberry32(302)
    );
    expect(afterTick2.pilot.nationPolicies?.slots.domestic).toEqual([
      'tong_dong_vien',
      'tang_cuong_tuan_tra',
    ]);
  });

  it('4) council majority proposal is applied on timeout via daily advanceBaseLifeToDay and logs formatted news', () => {
    const { pilot, alliedIds, lifeCfg } = makePolicyPilot(4, {
      alliedCount: 2,
      raidsActive: 2,
      securityScore: 60,
      worldDay: 10,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.policies = true;
    nationCfg.switches.council = true;
    nationCfg.policies.postureSlots = 0;
    nationCfg.council.voteDays = 3;
    nationCfg.inbox.riskByAction.council_policy = 'medium';

    // Put 4 military managers in office (all like 'tong_dong_vien') -> guaranteed 4/0 majority
    const militaryManagers = getRosterGroup('vss_manager')
      .filter((m) => m.group === 'vss_manager' && m.domain === 'military')
      .slice(0, 4);
    expect(militaryManagers.length).toBeGreaterThanOrEqual(3);

    const byId: NonNullable<PilotAccount['managers']>['byId'] = {};
    for (const m of militaryManagers) {
      byId[m.id] = { status: 'active', sectorId: alliedIds[0] };
    }
    const pilotWithCouncil: PilotAccount = {
      ...pilot,
      managers: { byId, candidateIds: [], candidatesMonth: 1 },
    };

    const tick = runMonthlyPoliciesTick(
      pilotWithCouncil,
      2,
      nationCfg,
      lifeCfg,
      mulberry32(401)
    );
    // Policy NOT applied directly while council proposal is open
    expect(tick.proposalItem).toBeDefined();
    expect(tick.pilot.nationPolicies?.slots.domestic[0]).toBeNull();

    const item = tick.proposalItem!;
    expect(item.kind).toBe('council_policy');
    expect(item.risk).toBe('medium');
    expect(item.deadlineDay).toBe(13);
    expect(item.councilPick).toBe('approve');
    const payload = item.payload as unknown as CouncilPolicyPayload;
    expect(payload.slot).toBe(0);
    expect(payload.from).toBeNull();
    expect(payload.to).toBe('tong_dong_vien');
    expect(payload.votesFor).toBe(militaryManagers.length);
    expect(payload.votesAgainst).toBe(0);
    expect(payload.votes).toHaveLength(militaryManagers.length);

    // Timeout at day 13 applies council majority and refreshes base effects
    const atDeadline: PilotAccount = {
      ...tick.pilot,
      worldClock: { ...tick.pilot.worldClock, worldDay: 13 },
    };
    const daily = advanceBaseLifeToDay(
      atDeadline,
      lifeCfg,
      mulberry32(402),
      20,
      undefined,
      nationCfg
    );

    expect(daily.pilot.nationPolicies?.slots.domestic[0]).toBe('tong_dong_vien');
    expect(daily.pilot.nationInbox!.items[0].status).toBe('approved');
    expect(daily.pilot.nationInbox!.items[0].resolvedBy).toBe('council');
    expect(
      daily.pilot.baseStates[alliedIds[0]].life?.effectRows?.some(
        (r) => r.src === 'policy:tong_dong_vien'
      )
    ).toBe(true);

    const policyNews = daily.pilot.worldNews?.find((n) => n.kind === 'policy');
    expect(policyNews).toBeDefined();
    const formatted = formatWorldNewsEntry(policyNews!, {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: lifeCfg.security.bands,
    });
    expect(formatted).toContain(
      `Tổng động viên được áp dụng (hội đồng ${militaryManagers.length}/0)`
    );
  });

  it('5) commander veto (reject) on council proposal keeps the old policy untouched', () => {
    const { pilot, alliedIds, lifeCfg } = makePolicyPilot(5, {
      alliedCount: 2,
      raidsActive: 2,
      securityScore: 60,
      worldDay: 20,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.policies = true;
    nationCfg.switches.council = true;
    nationCfg.policies.postureSlots = 0;

    const militaryManagers = getRosterGroup('vss_manager')
      .filter((m) => m.group === 'vss_manager' && m.domain === 'military')
      .slice(0, 3);
    const byId: NonNullable<PilotAccount['managers']>['byId'] = {};
    for (const m of militaryManagers) {
      byId[m.id] = { status: 'active', sectorId: alliedIds[0] };
    }

    const pilotWithOldPolicy: PilotAccount = {
      ...pilot,
      nationPolicies: {
        slots: {
          posture: [null, null],
          domestic: ['uu_tien_kinh_te', null],
          manualPosture: [false, false],
          manualDomestic: [false, false],
        },
      },
      managers: { byId, candidateIds: [], candidatesMonth: 1 },
    };

    const tick = runMonthlyPoliciesTick(
      pilotWithOldPolicy,
      4,
      nationCfg,
      lifeCfg,
      mulberry32(501)
    );
    expect(tick.proposalItem).toBeDefined();
    const proposal = tick.proposalItem!;
    const payload = proposal.payload as unknown as CouncilPolicyPayload;
    expect(payload.from).toBe('uu_tien_kinh_te');
    expect(payload.to).toBe('tong_dong_vien');

    // Commander vetoes via resolveInboxItem(..., 'reject')
    const veto = resolveInboxItem(
      tick.pilot,
      proposal.id,
      'reject',
      undefined,
      nationCfg,
      lifeCfg
    );
    expect(veto.ok).toBe(true);
    expect(veto.item?.status).toBe('rejected');
    expect(veto.item?.resolvedBy).toBe('commander');
    expect(veto.pilot!.nationPolicies?.slots.domestic[0]).toBe('uu_tien_kinh_te');
    expect(
      veto.pilot!.worldNews?.some((n) => n.kind === 'policy') ?? false
    ).toBe(false);
  });
});
