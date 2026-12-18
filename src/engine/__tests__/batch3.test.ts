// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PrestageDialog } from '../../components/PrestageDialog';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseRuntimeState,
  BattleState,
  CombatUnit,
  MechClassId,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { applyMonthlyBaseEconomy } from '../baseEconomy';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { canSeeIntel, describeIntel } from '../enemyFaction';
import { neighbours } from '../frontline';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../nationConfig';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
  translate('vi', k, p);

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  classId: MechClassId,
  level: number,
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: 'front',
    formationCol: 0,
    isPlayer: false,
    classId,
    level,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 1000,
      maxShield: 500,
      maxSp: 100,
      speed: 80,
      attackPower: 50,
      defenseRating: 25,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 40,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
    },
    hp: 1000,
    shield: 500,
    sp: 100,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
    ...overrides,
  };
}

function makeBattle(
  units: CombatUnit[],
  overrides: Partial<BattleState> = {}
): BattleState {
  return {
    sectorId: 'border_outpost',
    kind: 'assault',
    deployedGearId: 'striker',
    squadSize: 4 as BattleState['squadSize'],
    round: 1,
    turnCounter: 0,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: units.find((u) => u.side === 'enemy')?.id ?? null,
    selectedAllyTargetId: units.find((u) => u.side === 'ally')?.id ?? null,
    lastPlayerTargetId: units.find((u) => u.side === 'enemy')?.id ?? null,
    autoStopNotice: null,
    wingmanChat: null,
    log: [],
    events: [],
    roundSnapshots: [],
    fxEvents: [],
    popups: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
    activeEventIds: [],
    prestage: { active: true, appliedByUnit: {} },
    ...overrides,
  };
}

describe('TASK BATCH-3 — BASE-WP-1, INTEL-CFG, PREP-3b', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('1) base WP month: outpost 12 x10 -> base 84 / nation 36, mult 0 -> nothing', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.economy = true;
    lifeCfg.tiers[0].incomeMultPct = 100;

    const sector: SectorDefinition = {
      ...getMapNodes()[0],
      id: 'wp_outpost',
      baseType: 'outpost',
      monthlyCredits: 100,
      monthlyWarPoints: 12,
    };

    const baseStates: Record<string, BaseRuntimeState> = {
      wp_outpost: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: {
          tier: 1,
          pop: lifeCfg.tiers[0].popCap,
          supply: 80,
          score: 10,
          traits: [],
          fund: 0,
          fundWp: 0,
          garrison: { ready: 0, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay: 0,
        },
      },
    };

    const nationMult10 = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationMult10.switches.battleFund = true;
    nationMult10.battleFund.baseWpMonthlyMult = 10;
    nationMult10.battleFund.taxWpPct = 30;

    const res10 = applyMonthlyBaseEconomy(
      baseStates,
      baseStates,
      0,
      30,
      lifeCfg,
      [sector],
      nationMult10
    );
    expect(res10.baseStates.wp_outpost.life?.fundWp).toBe(84);
    expect(res10.nationWpEarned).toBe(36);
    expect(res10.warPointsEarned).toBe(12);
    expect(res10.baseStates.wp_outpost.life?.battleMonth).toBeUndefined();
    expect(
      res10.ledgerEntries?.some(
        (e) => e.kind === 'income' && e.currency === 'wp' && e.amount === 36
      )
    ).toBe(true);

    const nationMult0 = cloneNationConfig(nationMult10);
    nationMult0.battleFund.baseWpMonthlyMult = 0;
    const res0 = applyMonthlyBaseEconomy(
      baseStates,
      baseStates,
      0,
      30,
      lifeCfg,
      [sector],
      nationMult0
    );
    expect(res0.baseStates.wp_outpost.life?.fundWp).toBe(0);
    expect(res0.nationWpEarned).toBe(0);
    expect(
      res0.ledgerEntries?.some(
        (e) => e.kind === 'income' && e.currency === 'wp'
      )
    ).toBe(false);
  });

  it('2) canSeeIntel respects disabled and removed rows and sanitizer drops unknown keys', () => {
    const sanitized = sanitizeNationConfig({
      intelFeatures: [
        { key: 'mgrName', minLevel: 1, enabled: true },
        { key: 'bagRecovery', minLevel: 2, enabled: false },
        { key: 'unknownExtraKey' as never, minLevel: 1, enabled: true },
      ],
    });
    expect(sanitized.intelFeatures?.map((r) => r.key)).toEqual([
      'mgrName',
      'bagRecovery',
    ]);

    const adminCfg: Pick<AdminConfig, 'nation'> = { nation: sanitized };
    expect(canSeeIntel('mgrName', 1, adminCfg)).toBe(true);
    expect(canSeeIntel('bagRecovery', 3, adminCfg)).toBe(false);
    expect(canSeeIntel('bagFull', 3, adminCfg)).toBe(false);
  });

  it('3) describeIntel follows edited minLevel including showDoctrine', () => {
    const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nation.intelFeatures = (nation.intelFeatures ?? []).map((row) => {
      if (row.key === 'mgrName') return { ...row, minLevel: 2 };
      if (row.key === 'leaderDoctrine') return { ...row, minLevel: 3 };
      if (row.key === 'leaderApproval') return { ...row, minLevel: 2 };
      return row;
    });
    const adminCfg: Pick<AdminConfig, 'nation'> = { nation };

    const lvl1 = describeIntel(1, 'leader', adminCfg);
    expect(lvl1.showName).toBe(false);
    expect(lvl1.showDoctrine).toBe(false);
    expect(lvl1.showApproval).toBe(false);

    const lvl2 = describeIntel(2, 'leader', adminCfg);
    expect(lvl2.showName).toBe(true);
    expect(lvl2.showDoctrine).toBe(false);
    expect(lvl2.showApproval).toBe(true);
    expect(lvl2.showTermLeft).toBe(true);

    const lvl3 = describeIntel(3, 'leader', adminCfg);
    expect(lvl3.showDoctrine).toBe(true);
  });

  it('4) old prestage enemyBagCountLevel 3 migrates once to bagFull 3 (and 4 disables)', () => {
    const fresh = createFreshCampaignState('MigrateIntel', 'striker', () => 0.5);
    const oldAdmin = { ...createDefaultAdminConfig() } as Record<string, unknown>;
    delete oldAdmin.intelBagMigrated;
    oldAdmin.nation = {
      ...DEFAULT_NATION_CONFIG,
      intelFeatures: undefined,
    };
    oldAdmin.prestage = {
      enabled: true,
      countdownSec: 3,
      groupFromSize: 10,
      enemyBagHintLevel: 1,
      enemyBagCountLevel: 3,
    };

    const migrated = migrateSaveData(
      {
        version: CURRENT_SAVE_VERSION,
        pilot: fresh.pilot,
        adminConfig: oldAdmin as never,
        shopStock: fresh.shopStock,
        battlesUntilRestock: 1,
        inventoryFilterState: fresh.inventoryFilterState,
        quickSellConfig: fresh.quickSellConfig,
      },
      CURRENT_SAVE_VERSION
    );

    const bagRecoveryRow = migrated.adminConfig.nation?.intelFeatures?.find(
      (r) => r.key === 'bagRecovery'
    );
    const bagFullRow = migrated.adminConfig.nation?.intelFeatures?.find(
      (r) => r.key === 'bagFull'
    );
    expect(migrated.adminConfig.intelBagMigrated).toBe(true);
    expect(bagRecoveryRow).toEqual({ key: 'bagRecovery', minLevel: 1, enabled: true });
    expect(bagFullRow).toEqual({ key: 'bagFull', minLevel: 3, enabled: true });

    // Once migrated, editing bagFull to minLevel 2 is preserved even if old prestage says 3
    const editedNation = cloneNationConfig(migrated.adminConfig.nation!);
    editedNation.intelFeatures = editedNation.intelFeatures!.map((r) =>
      r.key === 'bagFull' ? { ...r, minLevel: 2 } : r
    );
    const reloaded = migrateSaveData(
      {
        ...migrated,
        adminConfig: {
          ...migrated.adminConfig,
          nation: editedNation,
          prestage: {
            enabled: true,
            countdownSec: 3,
            groupFromSize: 10,
            enemyBagHintLevel: 4,
            enemyBagCountLevel: 3,
          },
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(
      reloaded.adminConfig.nation?.intelFeatures?.find((r) => r.key === 'bagFull')
    ).toEqual({ key: 'bagFull', minLevel: 2, enabled: true });

    // Value 4 migrates as disabled
    const disabledOldAdmin = { ...createDefaultAdminConfig() } as Record<string, unknown>;
    delete disabledOldAdmin.intelBagMigrated;
    disabledOldAdmin.prestage = {
      enabled: true,
      countdownSec: 3,
      groupFromSize: 10,
      enemyBagHintLevel: 2,
      enemyBagCountLevel: 4,
    };
    const disabledRes = migrateSaveData(
      {
        ...migrated,
        adminConfig: disabledOldAdmin as never,
      },
      CURRENT_SAVE_VERSION
    );
    expect(
      disabledRes.adminConfig.nation?.intelFeatures?.find((r) => r.key === 'bagFull')
        ?.enabled
    ).toBe(false);
  });

  it('5) PrestageDialog enemy bag renders recovery+Khac at intel 2 and full family+tier list at intel 3', () => {
    const fresh = createFreshCampaignState('BagTest', 'striker', () => 0.5);
    const nodes = getMapNodes();
    const alliedId = nodes[0].id;
    const neighbourHostileId = neighbours(alliedId).find((id) => id !== alliedId)!;
    const reconId = nodes.find(
      (n) => n.id !== alliedId && n.id !== neighbourHostileId
    )!.id;

    const baseStates: PilotAccount['baseStates'] = {};
    for (const n of nodes) {
      baseStates[n.id] = {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      };
    }
    baseStates[alliedId] = {
      faction: 'allied',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
    baseStates[reconId] = {
      faction: 'hostile',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
      life: {
        tier: 1,
        pop: 0,
        supply: 60,
        score: 20,
        traits: [],
        fund: 0,
        garrison: { ready: 2, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        buildings: [],
        lastUpdateDay: 0,
        intelUntil: 10,
      },
    };
    const pilot: PilotAccount = {
      ...fresh.pilot,
      worldClock: {
        ...fresh.pilot.worldClock,
        worldDay: 2,
      },
      unlockedSectorIds: [alliedId, neighbourHostileId, reconId],
      baseStates,
    };

    const adminCfg = createDefaultAdminConfig();
    useGameStore.setState({
      language: 'vi',
      screen: 'BATTLE',
      adminConfig: adminCfg,
      pilot,
      battle: null,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    const units = [
      makeUnit('a1', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('e1', 'Vanguard', 'enemy', 'siege', 12),
    ];
    const supplyByUnit = {
      e1: {
        usedThisTurn: 0,
        usedCountsByTemplate: {},
        cooldownsByTemplate: {},
        stockByTemplate: {
          sup_hp_t2: 3,
          sup_shield_t1: 2,
          sup_sp_t1: 1,
          sup_scan_t1: 5,
        },
      },
    };

    // Intel level 2 -> recovery + Khac
    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: neighbourHostileId, supplyByUnit }),
          supplyRows: [],
          adminConfig: adminCfg,
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    const strip2 = container.querySelector(
      '[data-testid="prestage-enemy-intel-strip"]'
    )?.textContent;
    expect(strip2).toContain('Túi vật tư địch: Hồi máu 3 · Giáp 2 · SP 1 · Khác 5');
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-chip"]')
        ?.textContent
    ).toBe('Tình báo cấp 2');

    // Intel level 3 -> full family + tier list
    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: reconId, supplyByUnit }),
          supplyRows: [],
          adminConfig: adminCfg,
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    const strip3 = container.querySelector(
      '[data-testid="prestage-enemy-intel-strip"]'
    )?.textContent;
    expect(strip3).toContain('Túi vật tư địch: HP T2 x3 · Khiên T1 x2 · SP T1 x1 · Tiện ích T1 x5');
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-chip"]')
        ?.textContent
    ).toBe('Tình báo cấp 3');
  });
});
