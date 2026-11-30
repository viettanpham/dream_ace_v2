// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PriceTableAdminBlock } from '../../components/admin/PriceTableAdminBlock';
import { SupplyEconomyAdminBlock } from '../../components/admin/SupplyEconomyAdminBlock';
import { SupplyLoadoutBar } from '../../components/SupplyLoadoutBar';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import {
  getSupplyTemplateById,
  SUPPLY_TEMPLATES,
  validateSupplyTemplates,
} from '../../data/consumables';
import rawConsumablesJson from '../../data/consumables.json';
import { getStatusEntry } from '../../data/statusEffects';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatUnit } from '../../types/game';
import {
  createInitialBattleState,
  getEffectiveUnitDefense,
  resolveUnitAction,
} from '../combat';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { runNpcSupplyStep } from '../npcSupply';
import { generateSupplyShopStock, generateSupplyShopStockWp } from '../shop';
import { applyStatus } from '../statusEngine';
import {
  applyBattleSupplyUse,
  DEFAULT_SUPPLY_BUFF_MULT_PCT,
  isAutoSupplyAllowed,
  MAX_SUPPLY_BUFF_MULT_PCT,
  sanitizeSupplyBuffMultPct,
} from '../supplies';
import { DEFAULT_AUTO_SUPPLIES_CONFIG, pickAutoSupplies } from '../supplyAi';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NEW_BUFF_IDS = [
  'sup_atk_t1',
  'sup_atk_t2',
  'sup_atk_t3',
  'sup_atk_t4',
  'sup_atk_t5',
  'sup_def_t1',
  'sup_def_t2',
  'sup_def_t3',
  'sup_def_t4',
  'sup_def_t5',
  'sup_crit_t1',
  'sup_crit_t2',
  'sup_crit_t3',
  'sup_crit_t4',
  'sup_crit_t5',
] as const;

function makeUnit(overrides: Partial<CombatUnit> = {}): CombatUnit {
  return {
    id: 'ally_player',
    name: 'Vance',
    callsign: 'Vance',
    side: 'ally',
    row: 'front',
    formationCol: 0,
    isPlayer: true,
    classId: 'striker',
    level: 40,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 2000,
      maxShield: 500,
      maxSp: 200,
      speed: 100,
      attackPower: 100,
      defenseRating: 50,
      dodgeChance: 0,
      critChance: 10,
      skillPower: 50,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    hp: 2000,
    shield: 500,
    sp: 200,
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
    kind: 'patrol',
    squadSize: 4,
    sourceId: null,
    deployedGearId: 'striker',
    round: 1,
    turnCounter: 0,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: units.find((u) => u.side === 'enemy')?.id ?? null,
    selectedAllyTargetId: units.find((u) => u.side === 'ally')?.id ?? null,
    lastPlayerTargetId: null,
    autoStopNotice: null,
    log: [],
    events: [],
    roundSnapshots: [],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    wingmanChat: null,
    summary: null,
    isResolving: false,
    turnStep2Used: 0,
    turnLockedSkillIds: [],
    npcSupply: {
      stockByUnit: {},
      sectorSupply: 100,
      emergencyUsed: { ally: false, enemy: false },
    },
    ...overrides,
  };
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK CS5 — Battle buff supplies ATK / DEF / Crit + Admin fields', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
    vi.restoreAllMocks();
  });

  it('1) catalog has 51 valid templates, Credit shop & PriceTable list new buffs, WP shop excludes them, vi/en keys match', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const validated = validateSupplyTemplates(rawConsumablesJson);
    expect(validated).toHaveLength(51);
    expect(SUPPLY_TEMPLATES).toHaveLength(51);
    expect(warnSpy).not.toHaveBeenCalled();

    for (const id of NEW_BUFF_IDS) {
      expect(getSupplyTemplateById(id)).toBeDefined();
      expect(VI_TRANSLATIONS[`supply.${id}.name` as keyof typeof VI_TRANSLATIONS]).toBeTruthy();
      expect(EN_TRANSLATIONS[`supply.${id}.name` as keyof typeof EN_TRANSLATIONS]).toBeTruthy();
    }

    // Credit shop rolls from SUPPLY_TEMPLATES including all 15 new buff templates
    const seenCredit = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const creditStock = generateSupplyShopStock(
        99,
        { supplyShopMinTypes: 12, supplyShopMaxTypes: 12 },
        SUPPLY_TEMPLATES,
        makeSeededRng(seed)
      );
      for (const item of creditStock) seenCredit.add(item.templateId);
    }
    for (const id of NEW_BUFF_IDS) {
      expect(seenCredit.has(id)).toBe(true);
    }

    const wpStock = generateSupplyShopStockWp(
      99,
      { supplyShopMinQty: 12, supplyShopMaxQty: 12 },
      0,
      SUPPLY_TEMPLATES,
      makeSeededRng(13)
    );
    const wpIds = new Set(wpStock.map((x) => x.templateId));
    for (const id of NEW_BUFF_IDS) {
      expect(wpIds.has(id)).toBe(false);
    }

    // PriceTableAdminBlock lists all 51 including the 15 new templates in Vật tư tab
    const cfg = createDefaultAdminConfig();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(
        createElement(PriceTableAdminBlock, {
          adminConfig: cfg,
          adminUpdateConfig: vi.fn(),
        })
      );
    });
    for (const id of NEW_BUFF_IDS) {
      expect(
        container.querySelector(`[data-testid="admin-price-table-row-${id}"]`)
      ).not.toBeNull();
    }

    // VI / EN key parity check
    const viKeys = Object.keys(VI_TRANSLATIONS).sort();
    const enKeys = Object.keys(EN_TRANSLATIONS).sort();
    expect(viKeys).toEqual(enKeys);
  });

  it('2) ATK and DEF supplies apply BF02/BF03 registry buffs, increase combat stats/dmg, and never stack additively', () => {
    const atk3 = getSupplyTemplateById('sup_atk_t3')!; // +16%
    const atk5 = getSupplyTemplateById('sup_atk_t5')!; // +25%
    const def3 = getSupplyTemplateById('sup_def_t3')!; // +16%
    const def5 = getSupplyTemplateById('sup_def_t5')!; // +25%

    const ally = makeUnit({ id: 'ally_1', side: 'ally', isPlayer: true });
    const enemy = makeUnit({ id: 'enemy_1', side: 'enemy', isPlayer: false });

    const baseAction = resolveUnitAction(
      [ally, enemy],
      'ally_1',
      'attack',
      'enemy_1',
      1,
      undefined,
      () => 0.5
    );
    const baseDmg = baseAction.events.find((e) => e.type === 'damage')?.amount ?? 0;

    // Apply sup_atk_t3 -> BF02 (engineType atk_up) 0.16 (3t)
    const atkRes1 = applyBattleSupplyUse({
      units: [ally, enemy],
      unitId: 'ally_1',
      template: atk3,
      stock: 2,
      isOwnTurn: true,
    });
    expect(atkRes1.ok).toBe(true);
    if (!atkRes1.ok) return;
    const bf02After1 = atkRes1.units[0].statuses.find((s) => s.type === 'atk_up');
    expect(bf02After1?.magnitude).toBeCloseTo(0.16, 5);
    expect(bf02After1?.turnsRemaining).toBe(3);

    const buffedAction = resolveUnitAction(
      atkRes1.units,
      'ally_1',
      'attack',
      'enemy_1',
      1,
      undefined,
      () => 0.5
    );
    const buffedDmg = buffedAction.events.find((e) => e.type === 'damage')?.amount ?? 0;
    expect(buffedDmg).toBeGreaterThan(baseDmg);

    // Second ATK supply replaces/refreshes magnitude without adding 0.16 + 0.25
    const atkRes2 = applyBattleSupplyUse({
      units: atkRes1.units,
      unitId: 'ally_1',
      template: atk5,
      stock: 2,
      isOwnTurn: true,
    });
    expect(atkRes2.ok).toBe(true);
    if (!atkRes2.ok) return;
    const bf02List = atkRes2.units[0].statuses.filter((s) => s.type === 'atk_up');
    expect(bf02List).toHaveLength(1);
    expect(bf02List[0].magnitude).toBeCloseTo(0.25, 5);

    // Apply sup_def_t3 -> BF03 (engineType def_up) 0.16 (3t) increases getEffectiveUnitDefense; second DEF supply does not add
    const baseDef = getEffectiveUnitDefense(ally);
    const defRes1 = applyBattleSupplyUse({
      units: [ally, enemy],
      unitId: 'ally_1',
      template: def3,
      stock: 2,
      isOwnTurn: true,
    });
    expect(defRes1.ok).toBe(true);
    if (!defRes1.ok) return;
    const bf03After1 = defRes1.units[0].statuses.find((s) => s.type === 'def_up');
    expect(bf03After1?.magnitude).toBeCloseTo(0.16, 5);
    expect(bf03After1?.turnsRemaining).toBe(3);
    expect(getEffectiveUnitDefense(defRes1.units[0])).toBeGreaterThan(baseDef);

    const defRes2 = applyBattleSupplyUse({
      units: defRes1.units,
      unitId: 'ally_1',
      template: def5,
      stock: 2,
      isOwnTurn: true,
    });
    expect(defRes2.ok).toBe(true);
    if (!defRes2.ok) return;
    const bf03List = defRes2.units[0].statuses.filter((s) => s.type === 'def_up');
    expect(bf03List).toHaveLength(1);
    expect(bf03List[0].magnitude).toBeCloseTo(0.25, 5);
  });

  it('3) crit supply raises critChance by points via BF05 (highest rule) and BF05 skill status also counts', () => {
    const crit3 = getSupplyTemplateById('sup_crit_t3')!; // +8 pts
    const crit1 = getSupplyTemplateById('sup_crit_t1')!; // +4 pts

    const ally = makeUnit({ id: 'ally_1', side: 'ally', isPlayer: true });
    const enemy = makeUnit({ id: 'enemy_1', side: 'enemy', isPlayer: false });

    // Base crit = 10 -> rng 0.14 (14 < 10) does NOT crit
    const noCritAction = resolveUnitAction(
      [ally, enemy],
      'ally_1',
      'attack',
      'enemy_1',
      1,
      undefined,
      () => 0.14
    );
    expect(noCritAction.events.find((e) => e.type === 'damage')?.flags?.crit).toBeFalsy();

    // After sup_crit_t3 (+8 pts -> 18) -> rng 0.14 (14 < 18) CRITS
    const critRes = applyBattleSupplyUse({
      units: [ally, enemy],
      unitId: 'ally_1',
      template: crit3,
      stock: 2,
      isOwnTurn: true,
    });
    expect(critRes.ok).toBe(true);
    if (!critRes.ok) return;
    const bf05 = critRes.units[0].statuses.find((s) => s.registryId === 'BF05');
    expect(bf05?.magnitude).toBeCloseTo(0.08, 5);
    expect(bf05?.turnsRemaining).toBe(3);

    const critAction = resolveUnitAction(
      critRes.units,
      'ally_1',
      'attack',
      'enemy_1',
      1,
      undefined,
      () => 0.14
    );
    expect(critAction.events.find((e) => e.type === 'damage')?.flags?.crit).toBe(true);

    // Using weaker sup_crit_t1 (+4) keeps highest (0.08) without adding 8+4
    const critResLower = applyBattleSupplyUse({
      units: critRes.units,
      unitId: 'ally_1',
      template: crit1,
      stock: 2,
      isOwnTurn: true,
    });
    expect(critResLower.ok).toBe(true);
    if (!critResLower.ok) return;
    const bf05List = critResLower.units[0].statuses.filter((s) => s.registryId === 'BF05');
    expect(bf05List).toHaveLength(1);
    expect(bf05List[0].magnitude).toBeCloseTo(0.08, 5);

    // Skill-applied BF05 (+15 pts -> 25) also counts in computeCritWithOverflow
    const bf05Entry = getStatusEntry('BF05')!;
    const skillStatuses = applyStatus(ally.statuses, bf05Entry, {
      turns: 2,
      value: 0.15,
      sourceId: 'skill_bf05',
    });
    const skillUnit: CombatUnit = { ...ally, statuses: skillStatuses };
    const skillCritAction = resolveUnitAction(
      [skillUnit, enemy],
      'ally_1',
      'attack',
      'enemy_1',
      1,
      undefined,
      () => 0.2
    );
    expect(skillCritAction.events.find((e) => e.type === 'damage')?.flags?.crit).toBe(true);
  });

  it('4) Admin supplyBuffMultPct sanitizer + 200% doubles applied value + SupplyEconomyAdminBlock & SupplyLoadoutBar 5 slots', () => {
    expect(sanitizeSupplyBuffMultPct(undefined)).toEqual(DEFAULT_SUPPLY_BUFF_MULT_PCT);
    expect(
      sanitizeSupplyBuffMultPct({ atk: -5, def: Number.NaN, crit: 2_000_000_000 })
    ).toEqual({ atk: 0, def: 100, crit: MAX_SUPPLY_BUFF_MULT_PCT });

    const campaign = createFreshCampaignState('Pilot', 'striker', makeSeededRng(9));
    const adminConfig = {
      ...createDefaultAdminConfig(),
      supplyLoadoutSlots: 5,
      supplyUsesPerTurn: 2,
      supplyBuffMultPct: { atk: 200, def: 100, crit: 100 },
    };

    const ally = makeUnit({ id: 'ally_1', side: 'ally', isPlayer: true });
    const atk3 = getSupplyTemplateById('sup_atk_t3')!; // 16% * 200% = 32%
    const res = applyBattleSupplyUse({
      units: [ally],
      unitId: 'ally_1',
      template: atk3,
      stock: 2,
      isOwnTurn: true,
      cfg: adminConfig,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.units[0].statuses.find((s) => s.type === 'atk_up')?.magnitude).toBeCloseTo(
      0.32,
      5
    );

    useGameStore.setState({
      pilot: campaign.pilot,
      adminConfig,
      screen: 'HANGAR',
      battle: null,
      autoRepeatSession: null,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    const gear = campaign.pilot.gears.striker;
    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(SupplyEconomyAdminBlock),
          createElement(SupplyLoadoutBar, { variant: 'desktop', gear })
        )
      );
    });

    const slotsInput = container.querySelector(
      '[data-testid="admin-supply-loadout-slots"]'
    ) as HTMLInputElement;
    const usesInput = container.querySelector(
      '[data-testid="admin-supply-uses-per-turn"]'
    ) as HTMLInputElement;
    const exampleText =
      container.querySelector('[data-testid="admin-supply-buff-mult-example"]')?.textContent ?? '';
    expect(slotsInput.value).toBe('5');
    expect(usesInput.value).toBe('2');
    expect(exampleText).toContain('200%');
    expect(exampleText).toContain('32%');

    expect(container.querySelector('[data-testid="supply-loadout-count-desktop"]')?.textContent).toBe(
      '0/5'
    );
    const tileButtons = container.querySelectorAll('[data-testid^="supply-slot-desktop-"]');
    expect(tileButtons).toHaveLength(5);
  });

  it('5) NPC uses explicit ATK/DEF buff supply once under cooldown/limit; player auto keeps buff manual-only; fixed-seed battle unchanged', () => {
    const atk3 = getSupplyTemplateById('sup_atk_t3')!;
    expect(isAutoSupplyAllowed(atk3)).toBe(false);

    const playerUnit = makeUnit({ id: 'ally_1', side: 'ally', isPlayer: true });
    expect(
      pickAutoSupplies({
        unit: playerUnit,
        loadoutTemplates: [atk3],
        stockByTemplate: { sup_atk_t3: 2 },
        cfg: { ...DEFAULT_AUTO_SUPPLIES_CONFIG, enabled: true, buffAtStart: true },
        adminCfg: createDefaultAdminConfig(),
      })
    ).toEqual([]);

    // NPC with <70% HP uses sup_def_t3; second turn cannot reuse while on cooldown
    const npcLow = makeUnit({
      id: 'enemy_1',
      side: 'enemy',
      isPlayer: false,
      hp: 1000, // 50% HP
    });
    const battle1 = makeBattle([npcLow, playerUnit], {
      npcSupply: {
        stockByUnit: { enemy_1: { sup_atk_t3: 2, sup_def_t3: 2 } },
        sectorSupply: 100,
        emergencyUsed: { ally: false, enemy: false },
      },
    });
    const adminConfig = createDefaultAdminConfig();

    const step1 = runNpcSupplyStep({
      battle: battle1,
      unitId: 'enemy_1',
      adminConfig,
      templates: SUPPLY_TEMPLATES,
    });
    expect(step1.battle.npcSupply?.stockByUnit.enemy_1?.sup_def_t3).toBe(1);
    const enemyAfter1 = step1.battle.units.find((u) => u.id === 'enemy_1')!;
    expect(enemyAfter1.statuses.some((s) => s.type === 'def_up')).toBe(true);
    expect(
      step1.battle.supplyByUnit?.enemy_1?.cooldownsByTemplate?.sup_def_t3 ?? 0
    ).toBeGreaterThan(0);

    // Strip def_up without advancing cooldown -> cooldown still prevents reusing sup_def_t3; it uses sup_atk_t3 once
    const strippedBattle: BattleState = {
      ...step1.battle,
      units: step1.battle.units.map((u) =>
        u.id === 'enemy_1' ? { ...u, statuses: [] } : u
      ),
      supplyByUnit: {
        ...step1.battle.supplyByUnit,
        enemy_1: {
          ...step1.battle.supplyByUnit!.enemy_1,
          usedThisTurn: 0,
        },
      },
    };
    const step2 = runNpcSupplyStep({
      battle: strippedBattle,
      unitId: 'enemy_1',
      adminConfig,
      templates: SUPPLY_TEMPLATES,
    });
    expect(step2.battle.npcSupply?.stockByUnit.enemy_1?.sup_def_t3).toBe(1);
    expect(step2.battle.npcSupply?.stockByUnit.enemy_1?.sup_atk_t3).toBe(1);

    // Fixed-seed battle with no new supply used stays identical across identical runs
    const campaign = createFreshCampaignState('Pilot', 'striker', makeSeededRng(21));
    const bA = createInitialBattleState(
      campaign.pilot,
      'border_outpost',
      makeSeededRng(21),
      4,
      adminConfig,
      'patrol'
    );
    const bB = createInitialBattleState(
      campaign.pilot,
      'border_outpost',
      makeSeededRng(21),
      4,
      adminConfig,
      'patrol'
    );
    expect(bA.npcSupply?.stockByUnit).toEqual(bB.npcSupply?.stockByUnit);
    const firstActor = bA.turnOrder[0];
    const firstTarget = bA.units.find((u) => u.side !== bA.units[0].side)?.id ?? null;
    const actA = resolveUnitAction(
      bA.units,
      firstActor,
      'attack',
      firstTarget,
      1,
      adminConfig,
      makeSeededRng(99)
    );
    const actB = resolveUnitAction(
      bB.units,
      firstActor,
      'attack',
      firstTarget,
      1,
      adminConfig,
      makeSeededRng(99)
    );
    expect(actA.events.map((e) => e.amount)).toEqual(actB.events.map((e) => e.amount));
  });
});
