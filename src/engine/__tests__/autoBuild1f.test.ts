import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type {
  BaseLifeConfig,
  BaseLifeState,
  PilotAccount,
} from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { cancelBaseBuild } from '../baseBuildingsEngine';
import { computeBaseMonthlyUpkeep } from '../baseEconomy';
import { runBaseGovernment } from '../baseGovernment';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  createFreshCampaignState,
  DEFAULT_WORLD_TIME_CONFIG,
  migrateSaveData,
} from '../migration';

function makeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.buildings = true;
  cfg.switches.economy = true;
  cfg.autoBuild = {
    ...cfg.autoBuild!,
    enabled: true,
    everyDays: 5,
    policy: {
      enabled: true,
      emergencySupply: 15,
      emergencySiegeHpPct: 50,
      emergencyReserveMonths: 1,
      emergencyCooldownDays: 5,
      overrideMinDays: 1,
      holdDaysMigrated: true,
    },
    aid: {
      enabled: true,
      budgetPctPerMonth: 5,
      emergencyBudgetPctPerMonth: 5,
      peacePolicyBonusPct: 50,
      essentialLevel: 3,
      emergencyLevel: 3,
      reliefUpkeepMonths: 1,
    },
  };
  return cfg;
}

function makeCleanPilot(cfg: BaseLifeConfig, day = 10): PilotAccount {
  const fresh = createFreshCampaignState('AidTest', 'striker').pilot;
  const withLife = initBaseLife(
    {
      ...fresh,
      worldClock: { ...fresh.worldClock, worldDay: day },
      nationFund: 500_000,
      credits: 12_345,
      worldNews: [],
      nationLedger: [],
    },
    cfg,
    () => 0.5
  );
  // Clear initial raid flags and freeze non-target bases by default via high supply & no attack
  const baseStates = { ...withLife.baseStates };
  for (const id of Object.keys(baseStates)) {
    const st = baseStates[id];
    if (!st?.life) continue;
    baseStates[id] = {
      ...st,
      underAttack: false,
      life: {
        ...st.life,
        supply: 80,
      },
    };
  }
  return { ...withLife, baseStates };
}

describe('AUTO-BUILD-1f — Nation council building aid & emergency relief', () => {
  it('1) a broke base gets mo_rong paid by the nation and its own fund does not change', () => {
    const cfg = makeCfg();
    const basePilot = makeCleanPilot(cfg, 10);
    const nodes = getMapNodes();
    const target =
      nodes.find(
        (n) =>
          n.baseType !== 'capital' &&
          basePilot.baseStates[n.id]?.faction === 'allied'
      ) ?? nodes.find((n) => basePilot.baseStates[n.id]?.faction === 'allied')!;

    // Set base level = 9 (3+3+3), mo_rong missing => mo_rong Lv1 raises MK 0 -> 1; base fund = 150 (broke)
    const targetState = basePilot.baseStates[target.id];
    const targetLife: BaseLifeState = {
      ...targetState.life!,
      fund: 150,
      supply: 80,
      capitalScaled: false,
      mkFloor: undefined,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
        { id: 'ben_tau', level: 3, doneDay: null },
      ],
    };

    // Disable other bases from spending so nationFund delta is purely from target
    const nextStates = { ...basePilot.baseStates };
    for (const id of Object.keys(nextStates)) {
      if (id === target.id) {
        nextStates[id] = { ...targetState, faction: 'allied', life: targetLife };
      } else if (nextStates[id]?.life) {
        nextStates[id] = {
          ...nextStates[id],
          life: {
            ...nextStates[id].life!,
            gov: { ...(nextStates[id].life!.gov ?? {}), lastCheckDay: 10 },
          },
        };
      }
    }

    const pilot: PilotAccount = {
      ...basePilot,
      nationFund: 500_000,
      credits: 12_345,
      baseStates: nextStates,
    };

    const res = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const afterLife = res.pilot.baseStates[target.id].life!;
    const moRong = afterLife.buildings.find((b) => b.id === 'mo_rong');

    expect(moRong).toBeDefined();
    expect(moRong?.doneDay).not.toBeNull();
    expect(moRong?.buildPayer).toBe('nation');
    expect(afterLife.fund).toBe(150); // own fund unchanged
    expect(res.pilot.credits).toBe(12_345); // commander wallet untouched
    expect(res.pilot.nationFund).toBeLessThan(500_000);
    expect(
      (res.pilot.nationLedger ?? []).some(
        (e) => e.kind === 'build_aid' && e.sectorId === target.id && e.amount < 0
      )
    ).toBe(true);
    expect(res.pilot.nationInbox?.items ?? []).toHaveLength(0);
  });

  it('2) an attacked base without kho_tiep_te gets it plus one cash relief, and no second relief that month', () => {
    const cfg = makeCfg();
    const basePilot = makeCleanPilot(cfg, 10);
    const nodes = getMapNodes();
    const target =
      nodes.find(
        (n) =>
          n.baseType !== 'capital' &&
          basePilot.baseStates[n.id]?.faction === 'allied'
      ) ?? nodes.find((n) => basePilot.baseStates[n.id]?.faction === 'allied')!;

    const targetState = basePilot.baseStates[target.id];
    const targetLife: BaseLifeState = {
      ...targetState.life!,
      fund: 0,
      supply: 10,
      garrison: { ready: 4, damagedUntil: [] },
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null }],
    };
    const expectedUpkeep = computeBaseMonthlyUpkeep(targetLife, cfg);
    expect(expectedUpkeep).toBeGreaterThan(0);

    const nextStates = { ...basePilot.baseStates };
    for (const id of Object.keys(nextStates)) {
      if (id === target.id) {
        nextStates[id] = {
          ...targetState,
          faction: 'allied',
          underAttack: true,
          life: targetLife,
        };
      } else if (nextStates[id]?.life) {
        nextStates[id] = {
          ...nextStates[id],
          life: {
            ...nextStates[id].life!,
            gov: { ...(nextStates[id].life!.gov ?? {}), lastCheckDay: 10 },
          },
        };
      }
    }

    const pilot: PilotAccount = {
      ...basePilot,
      nationFund: 500_000,
      baseStates: nextStates,
    };

    const res1 = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    const after1 = res1.pilot.baseStates[target.id].life!;
    const kho = after1.buildings.find((b) => b.id === 'kho_tiep_te');

    expect(kho).toBeDefined();
    expect(kho?.buildPayer).toBe('nation');
    expect(after1.fund).toBe(expectedUpkeep); // 1 month upkeep cash relief

    // Verify immediate emergency news line formatting
    const emNews = res1.news.find((n) => n.params?.type === 'gov_emergency_aid');
    expect(emNews).toBeDefined();
    const formattedVi = formatWorldNewsEntry(emNews!, {
      lang: 'vi',
      t: (k, v) => translate('vi', k, v),
      worldTime: DEFAULT_WORLD_TIME_CONFIG,
      bands: cfg.security.bands,
    });
    expect(formattedVi).toContain('Quốc gia chi viện khẩn cấp');
    expect(formattedVi).toContain('Kho tiếp tế Lv1');

    // Drain base fund to 0 again and run another check in the SAME month (day 15): NO second relief
    const drainedPilot: PilotAccount = {
      ...res1.pilot,
      baseStates: {
        ...res1.pilot.baseStates,
        [target.id]: {
          ...res1.pilot.baseStates[target.id],
          life: { ...after1, fund: 0 },
        },
      },
    };
    const res2 = runBaseGovernment(drainedPilot, 15, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });
    expect(res2.pilot.baseStates[target.id].life!.fund).toBe(0);
  });

  it('3) normal budget empty but the emergency budget still pays', () => {
    const cfg = makeCfg();
    cfg.autoBuild!.aid = {
      ...cfg.autoBuild!.aid!,
      budgetPctPerMonth: 0, // normal budget = 0
      emergencyBudgetPctPerMonth: 5, // emergency budget = 25,000 from 500,000
    };
    const basePilot = makeCleanPilot(cfg, 10);
    const nodes = getMapNodes();
    const nonCapNodes = nodes.filter((n) => n.baseType !== 'capital');
    const normalBase = nonCapNodes[0]!;
    const emBase = nonCapNodes[1]!;

    const nextStates = { ...basePilot.baseStates };
    for (const id of Object.keys(nextStates)) {
      const st = nextStates[id];
      if (!st?.life) continue;
      if (id === normalBase.id) {
        nextStates[id] = {
          ...st,
          faction: 'allied',
          underAttack: false,
          life: {
            ...st.life,
            fund: 0,
            supply: 80,
            buildings: [],
          },
        };
      } else if (id === emBase.id) {
        nextStates[id] = {
          ...st,
          faction: 'allied',
          underAttack: true,
          life: {
            ...st.life,
            fund: 0,
            supply: 10,
            garrison: { ready: 2, damagedUntil: [] },
            buildings: [],
          },
        };
      } else {
        nextStates[id] = {
          ...st,
          life: { ...st.life, gov: { ...(st.life.gov ?? {}), lastCheckDay: 10 } },
        };
      }
    }

    const res = runBaseGovernment(
      { ...basePilot, nationFund: 500_000, baseStates: nextStates },
      10,
      cfg,
      undefined,
      { worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG }
    );

    // Normal base got NO aid because normal budget is 0
    expect(res.pilot.baseStates[normalBase.id].life!.buildings).toHaveLength(0);
    // Emergency base STILL got kho_tiep_te + relief paid from emergency budget
    const emLife = res.pilot.baseStates[emBase.id].life!;
    expect(
      emLife.buildings.some((b) => b.id === 'kho_tiep_te' && b.buildPayer === 'nation')
    ).toBe(true);
    expect(emLife.fund).toBeGreaterThan(0);
    expect(res.pilot.govAidState?.allied?.emergencySpent).toBeGreaterThan(0);
    expect(res.pilot.govAidState?.allied?.normalSpent).toBe(0);
  });

  it('4) hostile aid is paid from enemyFaction.fund and no inbox item is created', () => {
    const cfg = makeCfg();
    const basePilot = makeCleanPilot(cfg, 10);
    const nodes = getMapNodes();
    const hostileTarget = nodes.find(
      (n) =>
        n.baseType !== 'capital' &&
        basePilot.baseStates[n.id]?.faction === 'hostile'
    )!;

    const nextStates = { ...basePilot.baseStates };
    for (const id of Object.keys(nextStates)) {
      const st = nextStates[id];
      if (!st?.life) continue;
      if (id === hostileTarget.id) {
        nextStates[id] = {
          ...st,
          faction: 'hostile',
          underAttack: false,
          life: {
            ...st.life,
            fund: 0,
            supply: 80,
            buildings: [],
          },
        };
      } else {
        nextStates[id] = {
          ...st,
          life: { ...st.life, gov: { ...(st.life.gov ?? {}), lastCheckDay: 10 } },
        };
      }
    }

    const startEnemyFund = 400_000;
    const pilot: PilotAccount = {
      ...basePilot,
      nationFund: 500_000,
      credits: 12_345,
      baseStates: nextStates,
      enemyFaction: {
        ...(basePilot.enemyFaction ?? {
          name: 'Red Fleet',
          leaderId: null,
          termStartMonth: 1,
          termsServed: 0,
          approval: 50,
          approvalVss: 50,
          startHostileCount: 5,
          startAlliedCount: 5,
          history: [],
        }),
        fund: startEnemyFund,
        fundLedger: [],
      },
    };

    const res = runBaseGovernment(pilot, 10, cfg, undefined, {
      worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG,
    });

    const hostileLife = res.pilot.baseStates[hostileTarget.id].life!;
    const aided = hostileLife.buildings.find((b) => b.buildPayer === 'nation');
    expect(aided).toBeDefined();
    expect(hostileLife.fund).toBe(0);
    expect(res.pilot.enemyFaction!.fund).toBeLessThan(startEnemyFund);
    const spentDelta = startEnemyFund - res.pilot.enemyFaction!.fund!;
    const enemyLedgerRow = (res.pilot.enemyFaction?.fundLedger ?? []).find(
      (r) => r.month === 1
    );
    expect(enemyLedgerRow?.spent).toBe(spentDelta);
    expect(res.pilot.nationFund).toBe(500_000); // allied nationFund untouched
    expect(res.pilot.credits).toBe(12_345); // commander wallet untouched
    expect(res.pilot.nationInbox?.items ?? []).toHaveLength(0);
  });

  it('5) cancelled aid build refunds the nation and sanitizeBuildingStates preserves buildPayer nation', () => {
    const cfg = makeCfg();
    const basePilot = makeCleanPilot(cfg, 10);
    const nodes = getMapNodes();
    const target =
      nodes.find(
        (n) =>
          n.baseType !== 'capital' &&
          basePilot.baseStates[n.id]?.faction === 'allied'
      ) ?? nodes.find((n) => basePilot.baseStates[n.id]?.faction === 'allied')!;

    const nextStates = { ...basePilot.baseStates };
    for (const id of Object.keys(nextStates)) {
      const st = nextStates[id];
      if (!st?.life) continue;
      if (id === target.id) {
        nextStates[id] = {
          ...st,
          faction: 'allied',
          underAttack: false,
          life: {
            ...st.life,
            fund: 100,
            supply: 80,
            buildings: [],
          },
        };
      } else {
        nextStates[id] = {
          ...st,
          life: { ...st.life, gov: { ...(st.life.gov ?? {}), lastCheckDay: 10 } },
        };
      }
    }

    const started = runBaseGovernment(
      { ...basePilot, nationFund: 500_000, credits: 12_345, baseStates: nextStates },
      10,
      cfg,
      undefined,
      { worldTimeCfg: DEFAULT_WORLD_TIME_CONFIG }
    );
    const activeBuilding = started.pilot.baseStates[target.id].life!.buildings.find(
      (b) => b.buildPayer === 'nation' && b.doneDay !== null
    )!;
    expect(activeBuilding).toBeDefined();

    // Verify migration sanitizer preserves buildPayer === 'nation', govReport, and govAidState at save v16
    const migrated = migrateSaveData(
      { pilot: started.pilot, adminConfig: { baseLife: cfg } },
      16
    );
    const migratedBuilding = migrated.pilot.baseStates[target.id].life!.buildings.find(
      (b) => b.id === activeBuilding.id
    );
    expect(migratedBuilding?.buildPayer).toBe('nation');
    expect(migrated.pilot.govReport?.length).toBeGreaterThan(0);
    expect(migrated.pilot.govAidState?.allied?.month).toBe(1);

    const fundBeforeCancel = migrated.pilot.nationFund!;
    const paidCost = activeBuilding.buildCost!;
    const expectedRefund = Math.round(paidCost * 0.5);

    const cancelRes = cancelBaseBuild(
      migrated.pilot,
      target.id,
      activeBuilding.id,
      cfg,
      11
    );
    expect(cancelRes.ok).toBe(true);
    expect(cancelRes.payer).toBe('nation');
    expect(cancelRes.refund).toBe(expectedRefund);
    expect(cancelRes.pilot!.nationFund).toBe(fundBeforeCancel + expectedRefund);
    expect(cancelRes.pilot!.baseStates[target.id].life!.fund).toBe(100);
    expect(cancelRes.pilot!.credits).toBe(12_345);
  });
});
