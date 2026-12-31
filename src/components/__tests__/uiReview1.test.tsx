// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { ITEM_TEMPLATES } from '../../data/items';
import {
  getClassKindCatalogSkills,
  getSkillCardId,
} from '../../data/skills';
import { generateItemInstance } from '../../engine/equipment';
import {
  getSkillLearnOrUpgradeCost,
  getSkillWpLearnOrUpgradeCost,
  validateLearnOrUpgradeSkill,
} from '../../engine/skills';
import { useGameStore } from '../../store/useGameStore';
import { initBaseLife } from '../../engine/baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { getBattleOptions } from '../../engine/frontline';
import type {
  BattleState,
  CombatUnit,
  ItemInstance,
  ShopItemListing,
  SkillDefinition,
} from '../../types/game';
import App from '../../App';
import {
  CampaignLoadingOverlay,
  getLoadingStageIndex,
} from '../CampaignLoadingOverlay';
import { MapView } from '../MapView';
import { ShopScreen } from '../ShopScreen';
import { SkillView } from '../SkillView';
import { WarehouseView } from '../WarehouseView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

function makeRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeTestItem(
  instanceId: string,
  opts: {
    slot?: 'main_weapon' | 'armor';
    price?: number;
    soldOut?: boolean;
    locked?: boolean;
  } = {}
): ShopItemListing {
  const slot = opts.slot ?? 'main_weapon';
  const tpl = ITEM_TEMPLATES.find((t) => t.slot === slot)!;
  const base = generateItemInstance(
    {
      templateId: tpl.id,
      tier: 1,
      rarity: 'rare',
      requiredLevel: 1,
      rollQuality: 72,
    },
    makeRng(instanceId.length * 17 + 9)
  );
  return {
    ...(base as ItemInstance),
    instanceId,
    price: opts.price ?? 120,
    soldOut: Boolean(opts.soldOut),
    locked: Boolean(opts.locked),
    favorited: false,
    isStarter: false,
    isNew: false,
    obtainedAt: 1700000000000,
  };
}

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: 'front',
    formationCol: 0,
    isPlayer,
    isBoss: false,
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 800,
      maxShield: 200,
      maxSp: 80,
      speed: 80,
      attackPower: 140,
      defenseRating: 60,
      dodgeChance: 10,
      critChance: 15,
      skillPower: 25,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 5,
      passiveSkillDmgPct: 0,
    },
    hp: 800,
    shield: 200,
    sp: 50,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
  };
}

function makePhoneBattle(): BattleState {
  const units = [
    makeUnit('u_player', 'Kaelen Vance', 'ally', true),
    makeUnit('u_enemy', 'Raider Alpha', 'enemy', false),
  ];
  return {
    sectorId: 'aegis_relay',
    deployedGearId: 'striker',
    squadSize: 2,
    round: 1,
    turnCounter: 1,
    units,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    selectedTargetId: 'u_enemy',
    selectedAllyTargetId: 'u_player',
    lastPlayerTargetId: 'u_enemy',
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
  };
}

function findNestedButtons(rootEl: Element): HTMLButtonElement[] {
  return Array.from(rootEl.querySelectorAll('button button')) as HTMLButtonElement[];
}

function getStrikerActiveSkills(): SkillDefinition[] {
  return getClassKindCatalogSkills('striker', 'active');
}

beforeEach(() => {
  window.localStorage.clear();
  setViewport(1440, 900);
  useGameStore.getState().resetCampaign();
  useGameStore.getState().startCampaign('Vance', 'striker');
  useGameStore.getState().setLanguage('vi');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('TASK UI-REVIEW-1', () => {
  it('1) phone battle root has fixed height, dock is outside scrolling log and last block, log defaults to line mode', () => {
    setViewport(390, 844);
    useGameStore.setState({
      screen: 'BATTLE',
      battle: makePhoneBattle(),
    });
    act(() => {
      root!.render(createElement(App));
    });

    const appRoot = container!.firstElementChild as HTMLElement;
    expect(appRoot.className).toContain('h-[100dvh]');
    expect(appRoot.className).toContain('overflow-hidden');

    const phoneLayout = container!.querySelector(
      '[data-testid="battle-phone-layout"]'
    ) as HTMLElement;
    expect(phoneLayout).not.toBeNull();
    const dock = container!.querySelector(
      '[data-testid="battle-manual-dock"]'
    ) as HTMLElement;
    const phoneLog = container!.querySelector(
      '[data-testid="battle-phone-docked-log"]'
    ) as HTMLElement;
    expect(dock).not.toBeNull();
    expect(phoneLog).not.toBeNull();
    expect(phoneLog.contains(dock)).toBe(false);
    expect(
      container!.querySelector('[data-testid="battle-phone-log-line"]')
    ).not.toBeNull();
    expect(phoneLayout.lastElementChild?.contains(dock)).toBe(true);
  });

  it('2) loading shows milestone text for 10/40/70/95% and has zero digits in overlay or banner', () => {
    expect(getLoadingStageIndex(10)).toBe(0);
    expect(getLoadingStageIndex(40)).toBe(1);
    expect(getLoadingStageIndex(70)).toBe(2);
    expect(getLoadingStageIndex(95)).toBe(3);

    vi.useFakeTimers();
    const renderAt = (doneDays: number, mode: 'full' | 'banner' = 'full') => {
      act(() => {
        useGameStore.setState({
          worldCatchUp: {
            active: true,
            mode,
            phase: 'running',
            totalDays: 100,
            doneDays,
            remainingDays: 100 - doneDays,
            startedAtMs: Date.now(),
          },
        });
        root!.render(createElement(CampaignLoadingOverlay));
      });
    };

    renderAt(10);
    const s1 =
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent ?? '';
    const prog1 =
      container!.querySelector('[data-testid="campaign-loading-progress"]')
        ?.textContent ?? '';
    expect(s1).toBe('Khởi động động cơ');
    expect(/\d/.test(s1)).toBe(false);
    expect(/\d/.test(prog1)).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    renderAt(40);
    expect(
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent
    ).toBe('Đang băng qua vành đai thiên thạch');

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    renderAt(70);
    expect(
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent
    ).toBe('Đã thấy căn cứ phía trước');

    act(() => {
      vi.advanceTimersByTime(1100);
    });
    renderAt(95);
    expect(
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent
    ).toBe('Gần tới rồi, chuẩn bị hạ cánh');
    expect(
      /\d/.test(
        container!.querySelector('[data-testid="campaign-loading-status"]')
          ?.textContent ?? ''
      )
    ).toBe(false);

    renderAt(50, 'banner');
    const bannerText =
      container!.querySelector('[data-testid="world-catchup-banner"]')
        ?.textContent ?? '';
    expect(bannerText).toContain('Đang cập nhật tin chiến trường');
    expect(/\d/.test(bannerText)).toBe(false);
  });

  it('3) loading milestone text never goes backwards when progress drops', () => {
    vi.useFakeTimers();
    const setPct = (doneDays: number) => {
      act(() => {
        useGameStore.setState({
          worldCatchUp: {
            active: true,
            mode: 'full',
            phase: 'running',
            totalDays: 100,
            doneDays,
            remainingDays: 100 - doneDays,
            startedAtMs: Date.now(),
          },
        });
        root!.render(createElement(CampaignLoadingOverlay));
      });
    };

    setPct(75);
    expect(
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent
    ).toBe('Đã thấy căn cứ phía trước');

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    setPct(20);
    expect(
      container!.querySelector('[data-testid="campaign-loading-status"]')
        ?.textContent
    ).toBe('Đã thấy căn cứ phía trước');
  });

  it('4) skill row action button upgrades one level, deducts price once, and opens no dialog', () => {
    const starter = getStrikerActiveSkills().find((s) => s.unlockLevel <= 1)!;
    const state0 = useGameStore.getState();
    const pilot = state0.pilot;
    const gear = pilot.gears.striker;
    const vCost = validateLearnOrUpgradeSkill(
      {
        ...pilot,
        credits: 999999,
        warPoints: 999999,
        gears: {
          ...pilot.gears,
          striker: {
            ...gear,
            level: 10,
            skillLevels: { ...gear.skillLevels, [starter.id]: 1 },
          },
        },
      },
      'striker',
      starter.id,
      state0.adminConfig
    );
    const expectedCost =
      vCost.tier === 'wp'
        ? getSkillWpLearnOrUpgradeCost(starter, 2, state0.adminConfig)
        : getSkillLearnOrUpgradeCost(starter, 2);

    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          credits: 50000,
          warPoints: 50000,
          gears: {
            ...pilot.gears,
            striker: {
              ...gear,
              level: 10,
              skillLevels: { ...gear.skillLevels, [starter.id]: 1 },
            },
          },
        },
      });
      root!.render(createElement(SkillView));
    });

    const btn = container!.querySelector(
      `[data-testid="skill-action-btn-${starter.id}"]`
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    const creditsBefore = useGameStore.getState().pilot.credits;
    const wpBefore = useGameStore.getState().pilot.warPoints ?? 0;

    act(() => {
      btn.click();
    });

    const afterState = useGameStore.getState();
    expect(afterState.pilot.gears.striker.skillLevels[starter.id]).toBe(2);
    expect(
      creditsBefore -
        afterState.pilot.credits +
        (wpBefore - (afterState.pilot.warPoints ?? 0))
    ).toBe(expectedCost);
    expect(
      document.body.querySelector('[data-testid="skill-detail-dialog"]')
    ).toBeNull();
  });

  it('5) skill row info area opens detail dialog and spends nothing', () => {
    const starter = getStrikerActiveSkills().find((s) => s.unlockLevel <= 1)!;
    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          credits: 5000,
          warPoints: 500,
        },
      });
      root!.render(createElement(SkillView));
    });

    const rowInfo = container!.querySelector(
      `[data-testid="skill-row-${starter.id}"]`
    ) as HTMLButtonElement;
    const creditsBefore = useGameStore.getState().pilot.credits;
    const lvBefore =
      useGameStore.getState().pilot.gears.striker.skillLevels[starter.id] ?? 0;

    act(() => {
      rowInfo.click();
    });

    expect(
      document.body.querySelector('[data-testid="skill-detail-dialog"]')
    ).not.toBeNull();
    expect(useGameStore.getState().pilot.credits).toBe(creditsBefore);
    expect(
      useGameStore.getState().pilot.gears.striker.skillLevels[starter.id] ?? 0
    ).toBe(lvBefore);
  });

  it('6) skill row blocked by money shows reason and does not upgrade', () => {
    const starter = getStrikerActiveSkills().find((s) => s.unlockLevel <= 1)!;
    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          credits: 0,
          warPoints: 0,
          gears: {
            ...pilot.gears,
            striker: {
              ...pilot.gears.striker,
              level: 10,
              skillLevels: { ...pilot.gears.striker.skillLevels, [starter.id]: 1 },
            },
          },
        },
      });
      root!.render(createElement(SkillView));
    });

    const btn = container!.querySelector(
      `[data-testid="skill-action-btn-${starter.id}"]`
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.textContent).toMatch(/Thiếu \d+/);

    act(() => {
      btn.click();
    });
    expect(useGameStore.getState().pilot.gears.striker.skillLevels[starter.id]).toBe(1);
  });

  it('7) skill row blocked by GEAR level shows "Cần GEAR cấp <n>"', () => {
    const lockedByLv = getStrikerActiveSkills().find((s) => s.unlockLevel > 1)!;
    const cardId = getSkillCardId(lockedByLv);
    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          credits: 99999,
          warPoints: 9999,
          ownedOpeningCards: [...(pilot.ownedOpeningCards ?? []), cardId],
          gears: {
            ...pilot.gears,
            striker: {
              ...pilot.gears.striker,
              level: 1,
            },
          },
        },
      });
      root!.render(createElement(SkillView));
    });

    const btn = container!.querySelector(
      `[data-testid="skill-action-btn-${lockedByLv.id}"]`
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.textContent).toContain(`Cần GEAR cấp ${lockedByLv.unlockLevel}`);
  });

  it('8) skill row missing card in WP shop navigates to WP shop', () => {
    const state0 = useGameStore.getState();
    const pilot = state0.pilot;
    const lockedSkill = getStrikerActiveSkills().find(
      (s) =>
        validateLearnOrUpgradeSkill(
          {
            ...pilot,
            ownedOpeningCards: [],
            gears: {
              ...pilot.gears,
              striker: {
                ...pilot.gears.striker,
                level: 50,
              },
            },
          },
          'striker',
          s.id,
          state0.adminConfig
        ).reason === 'missing_card'
    )!;
    expect(lockedSkill).toBeDefined();
    const cardId = getSkillCardId(lockedSkill);
    const openWpSpy = vi.spyOn(useGameStore.getState(), 'openWarPointShop');

    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          ownedOpeningCards: [],
          gears: {
            ...pilot.gears,
            striker: {
              ...pilot.gears.striker,
              level: 50,
            },
          },
        },
        cardShopStockWp: [cardId],
      });
      root!.render(createElement(SkillView));
    });

    const btn = container!.querySelector(
      `[data-testid="skill-action-btn-${lockedSkill.id}"]`
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain('Mua thẻ');
    act(() => {
      btn.click();
    });
    expect(openWpSpy).toHaveBeenCalledTimes(1);
  });

  it('9) skill row "Lắp" equips a learned unequipped active skill', () => {
    const unequipped = getStrikerActiveSkills().find((s) => s.unlockLevel <= 1)!;
    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          gears: {
            ...pilot.gears,
            striker: {
              ...pilot.gears.striker,
              level: 10,
              skillLevels: { ...pilot.gears.striker.skillLevels, [unequipped.id]: 1 },
              equippedSkillBar: [],
            },
          },
        },
      });
      root!.render(createElement(SkillView));
    });

    const equipBtn = container!.querySelector(
      `[data-testid="skill-equip-btn-${unequipped.id}"]`
    ) as HTMLButtonElement;
    expect(equipBtn).not.toBeNull();
    expect(equipBtn.textContent).toContain('Lắp');

    act(() => {
      equipBtn.click();
    });
    expect(
      useGameStore.getState().pilot.gears.striker.equippedSkillBar
    ).toContain(unequipped.id);
  });

  it('10) shop "Mua" buys once and sold-out row has no buy button', () => {
    const buyItem = makeTestItem('item_buy_once', { price: 100, soldOut: false });
    const soldItem = makeTestItem('item_sold_out', { price: 100, soldOut: true });
    const pilot = useGameStore.getState().pilot;

    act(() => {
      useGameStore.setState({
        shopSubTab: 'buy',
        pilot: { ...pilot, credits: 1000, inventory: [] },
        shopStock: [buyItem, soldItem],
      });
      root!.render(createElement(ShopScreen));
    });

    expect(
      container!.querySelector('[data-testid="shop-item-buy-btn-item_sold_out"]')
    ).toBeNull();

    const buyBtn = container!.querySelector(
      '[data-testid="shop-item-buy-btn-item_buy_once"]'
    ) as HTMLButtonElement;
    expect(buyBtn).not.toBeNull();
    act(() => {
      buyBtn.click();
    });

    expect(useGameStore.getState().pilot.credits).toBe(900);
    expect(
      useGameStore.getState().pilot.inventory.some((i) => i.instanceId === 'item_buy_once')
    ).toBe(true);
    expect(
      container!.querySelector('[data-testid="shop-item-buy-btn-item_buy_once"]')
    ).toBeNull();
  });

  it('11) no <button> inside a <button> in SkillView or ShopScreen', () => {
    const item = makeTestItem('item_nest_check', { price: 120 });
    act(() => {
      useGameStore.setState({
        shopSubTab: 'buy',
        shopStock: [item],
      });
      root!.render(createElement(SkillView));
    });
    expect(findNestedButtons(container!).length).toBe(0);

    act(() => {
      root!.render(createElement(ShopScreen));
    });
    expect(findNestedButtons(container!).length).toBe(0);
  });

  it('12) warehouse sheet equips item to active GEAR and sells unlocked item', () => {
    const equippable = makeTestItem('wh_equip_1', { slot: 'main_weapon', price: 200 });
    const sellable = makeTestItem('wh_sell_1', { slot: 'armor', price: 200 });
    const pilot = useGameStore.getState().pilot;

    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          inventory: [equippable, sellable],
          warehouse: [],
        },
      });
      root!.render(createElement(WarehouseView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="warehouse-cell-box-wh_equip_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    const equipBtn = document.body.querySelector(
      '[data-testid="warehouse-sheet-equip-btn"]'
    ) as HTMLButtonElement;
    expect(equipBtn).not.toBeNull();
    expect(equipBtn.disabled).toBe(false);
    act(() => {
      equipBtn.click();
    });
    expect(useGameStore.getState().pilot.gears.striker.equipped.main_weapon).toBe(
      'wh_equip_1'
    );

    const creditsBeforeSell = useGameStore.getState().pilot.credits;
    act(() => {
      (
        container!.querySelector(
          '[data-testid="warehouse-cell-box-wh_sell_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    const sellBtn = document.body.querySelector(
      '[data-testid="warehouse-sheet-sell-btn"]'
    ) as HTMLButtonElement;
    expect(sellBtn.disabled).toBe(false);
    act(() => {
      sellBtn.click();
    });
    expect(useGameStore.getState().pilot.credits).toBeGreaterThan(creditsBeforeSell);
    expect(
      useGameStore.getState().pilot.inventory.some((i) => i.instanceId === 'wh_sell_1')
    ).toBe(false);
  });

  it('13) warehouse sheet locks item and locked item cannot be sold', () => {
    const item = makeTestItem('wh_lock_1', { slot: 'armor', price: 200, locked: false });
    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          inventory: [item],
          warehouse: [],
        },
      });
      root!.render(createElement(WarehouseView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="warehouse-cell-box-wh_lock_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    const lockBtn = document.body.querySelector(
      '[data-testid="warehouse-sheet-lock-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      lockBtn.click();
    });
    expect(
      useGameStore.getState().pilot.inventory.find((i) => i.instanceId === 'wh_lock_1')
        ?.locked
    ).toBe(true);

    const sellBtn = document.body.querySelector(
      '[data-testid="warehouse-sheet-sell-btn"]'
    ) as HTMLButtonElement;
    expect(sellBtn.disabled).toBe(true);
    act(() => {
      sellBtn.click();
    });
    expect(
      useGameStore.getState().pilot.inventory.some((i) => i.instanceId === 'wh_lock_1')
    ).toBe(true);
  });

  it('14) blocked map option shows its reason and is not preselected', () => {
    const state = useGameStore.getState();
    const p = initBaseLife(
      JSON.parse(JSON.stringify(state.pilot)),
      DEFAULT_BASE_LIFE_CONFIG
    );
    p.baseStates.aegis_relay = {
      ...p.baseStates.aegis_relay,
      faction: 'allied',
      underAttack: false,
      life: {
        ...p.baseStates.aegis_relay.life!,
        patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
        garrison: { ready: 0, damagedUntil: [], restUntil: [] },
        localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
        support: { ready: 0, damagedUntil: [], restUntil: [] },
        missions: [],
      },
    };
    // Make both neighbours of aegis_relay allied so it becomes a rear base
    // (patrol blocked with map.reason.rearBase).
    p.baseStates.border_outpost = {
      ...p.baseStates.border_outpost,
      faction: 'allied',
      underAttack: false,
    };
    p.baseStates.veridian_colony = {
      ...p.baseStates.veridian_colony,
      faction: 'allied',
      underAttack: false,
    };
    const opts = getBattleOptions(p, 'aegis_relay', state.adminConfig);
    expect(opts.some((o) => !o.allowed)).toBe(true);

    act(() => {
      useGameStore.setState({ pilot: p });
      root!.render(createElement(MapView));
    });

    const card = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-list-card-aegis_relay"]'
    );
    if (card) {
      act(() => {
        card.click();
      });
    } else {
      const node = container!.querySelector<HTMLElement>(
        '[data-testid="map-node-aegis_relay"]'
      );
      expect(node).not.toBeNull();
      act(() => {
        node!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    }

    const blockedList = document.body.querySelector(
      '[data-testid="map-briefing-blocked-options"]'
    );
    const blockedReason = document.body.querySelector(
      '[data-testid="map-deploy-blocked-reason"]'
    );
    expect(blockedList !== null || blockedReason !== null).toBe(true);
    if (blockedList) {
      expect(blockedList.textContent?.trim().length).toBeGreaterThan(0);
    }
    if (blockedReason) {
      expect(blockedReason.textContent?.trim().length).toBeGreaterThan(0);
      expect(document.body.querySelector('[data-testid="map-deploy-btn"]')).toBeNull();
    }
  });
});
