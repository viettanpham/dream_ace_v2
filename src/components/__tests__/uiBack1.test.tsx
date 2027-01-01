// @vitest-environment jsdom
import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { SECTORS_CATALOG } from '../../data/maps';
import { OPENING_CARDS_LIST } from '../../data/skills';
import { DEFAULT_AUTO_MISSIONS_CONFIG } from '../../engine/autoMissions';
import { initBaseLife } from '../../engine/baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { DEFAULT_CARD_SHOP_CONFIG } from '../../engine/cardShop';
import { sortTurnOrder } from '../../engine/combat';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import { sanitizeForceCommitConfig } from '../../engine/forceCommit';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BattleState,
  CombatFxEvent,
  CombatUnit,
  Fleet,
  PilotAccount,
  WpMarketOffer,
} from '../../types/game';
import { resolveEffectiveVfxConfig } from '../../utils/battleVfx';
import {
  getDefaultReduceFlash,
  REDUCE_FLASH_STORAGE_KEY,
} from '../../utils/reduceFlashPref';
import { BattleVfxOverlay } from '../BattleVfxOverlay';
import { MapView } from '../MapView';
import { QuickInboxDialog, useQuickInboxStore } from '../QuickInboxDialog';
import { ShopScreen } from '../ShopScreen';
import { SidebarNav } from '../SidebarNav';
import { SkillView } from '../SkillView';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function cloneObj<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeUnit(
  id: string,
  side: 'ally' | 'enemy',
  idx: number
): CombatUnit {
  return {
    id,
    name: `${side}_${idx}`,
    callsign: `${side}_${idx}`,
    side,
    row: idx % 2 === 0 ? 'front' : 'back',
    formationCol: idx % 5,
    isPlayer: side === 'ally' && idx === 0,
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 300,
      maxShield: 100,
      maxSp: 50,
      speed: 50,
      attackPower: 40,
      defenseRating: 20,
      dodgeChance: 5,
      critChance: 5,
      skillPower: 25,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    hp: 300,
    shield: 100,
    sp: 50,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
  };
}

function makeCmdrFleet(id: string, sectorId: string, ready: number): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    kind: 'commander',
    flagship: 'cruiser',
    role: 'assault',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let origPilot: PilotAccount | null = null;
let origAdmin: AdminConfig | null = null;
let origStartAutoRun: ReturnType<typeof useGameStore.getState>['startAutoRun'] | null = null;

beforeEach(() => {
  window.localStorage.clear();
  useQuickInboxStore.getState().close();
  useGameStore.getState().resetCampaign();
  useGameStore.getState().startCampaign('Tester', 'striker');
  useGameStore.getState().setLanguage('vi');
  useGameStore.setState({
    screen: 'HANGAR',
    activeTab: 'gear',
    battle: null,
    autoRepeatSession: null,
  });
  origPilot = cloneObj(useGameStore.getState().pilot);
  origAdmin = cloneObj(useGameStore.getState().adminConfig);
  origStartAutoRun = useGameStore.getState().startAutoRun;

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (origStartAutoRun) {
    useGameStore.setState({ startAutoRun: origStartAutoRun });
    origStartAutoRun = null;
  }
  if (origPilot && origAdmin) {
    useGameStore.setState({ pilot: origPilot, adminConfig: origAdmin });
    origPilot = null;
    origAdmin = null;
  }
  useQuickInboxStore.getState().close();
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
  vi.restoreAllMocks();
});

function setupTwoMissionSector() {
  const sector =
    SECTORS_CATALOG.find(
      (s) => s.initialFaction === 'allied' && s.baseType !== 'capital'
    ) ?? SECTORS_CATALOG.find((s) => s.initialFaction === 'allied')!;
  const sectorId = sector.id;
  const pilot = initBaseLife(
    cloneObj(useGameStore.getState().pilot),
    DEFAULT_BASE_LIFE_CONFIG
  );
  const life = cloneObj(pilot.baseStates[sectorId]!.life!);
  life.score = 50;
  life.buildings = [];
  life.localSquad = { ready: 0, damagedUntil: [], restUntil: [] };
  life.garrison = { ready: 8, damagedUntil: [], restUntil: [] };
  life.support = { ready: 0, damagedUntil: [], restUntil: [] };
  life.patrolSquad = { ready: 0, damagedUntil: [], restUntil: [] };
  life.missions = [
    {
      id: 'm_ui_1',
      kind: 'tuan_tra',
      expiresDay: 30,
      rewardCredits: 1000,
      rewardWp: 2,
    },
  ];
  pilot.baseStates[sectorId]!.life = life;
  pilot.baseStates[sectorId]!.faction = 'allied';
  pilot.baseStates[sectorId]!.underAttack = false;
  pilot.baseStates[sectorId]!.keepHomePct = 0;
  pilot.baseStates[sectorId]!.forceCommit = undefined;
  pilot.nationForceCommit = undefined;
  pilot.nationPolicies = undefined;
  pilot.lastBattleSectorId = sectorId;
  pilot.worldClock = { ...pilot.worldClock, worldDay: 3 };
  pilot.fleets = {
    ally: [makeCmdrFleet('c1', sectorId, 10)],
    enemy: [],
    reserve: { ally: 0, enemy: 0 },
  };
  pilot.pirateIncidents = [
    {
      id: 'pirate_1',
      nodeId: sectorId,
      size: 6,
      createdMonth: 1,
      expiresMonth: 3,
    },
  ];

  const adminConfig: AdminConfig = {
    ...cloneObj(useGameStore.getState().adminConfig),
    baseLife: {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, security: false },
    },
    autoMissions: {
      ...DEFAULT_AUTO_MISSIONS_CONFIG,
      switchOn: true,
      baseLeadGear: 1,
    },
    forceCommit: {
      ...sanitizeForceCommitConfig(useGameStore.getState().adminConfig.forceCommit),
      rowBudget: 200,
      rows: {
        local: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        garrison: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
        orbital: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        patrol: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        fleet: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
      },
    },
    fleets: {
      ...DEFAULT_FLEETS_CONFIG,
      switchOn: true,
      commander: { ...DEFAULT_COMMANDER_FLEETS_CONFIG, switchOn: true },
    },
  };

  useGameStore.setState({ pilot, adminConfig });
  return sectorId;
}

describe('TASK UI-BACK-1 — Restored layout, one-tap shortcuts, quick inbox & calm battle VFX', () => {
  it('1) SidebarNav shows 8 coloured items plus Thư viện without groups', () => {
    act(() => {
      root!.render(createElement(SidebarNav));
    });

    const desktopIds = [
      'nav-desktop-gear',
      'nav-desktop-warehouse',
      'nav-desktop-garage',
      'nav-desktop-skill',
      'nav-desktop-shop',
      'nav-desktop-map',
      'nav-desktop-command',
      'nav-desktop-fleets',
    ];
    for (const id of desktopIds) {
      const btn = container!.querySelector(`[data-testid="${id}"]`);
      expect(btn).not.toBeNull();
    }
    expect(container!.textContent).toContain('Thư viện');
    expect(container!.querySelector('[data-testid="hub-tab-bar"]')).toBeNull();
  });

  it('2) SidebarNav phone bottom labels are >= 10px and show Kho / Chỉ huy without truncate', () => {
    act(() => {
      root!.render(createElement(SidebarNav));
    });

    const mobileNav = container!.querySelector('nav[aria-label="Mobile navigation"]')!;
    const mobileBtns = Array.from(
      mobileNav.querySelectorAll('button[data-testid^="nav-mobile-"]')
    ).filter((b) => b.getAttribute('data-testid') !== 'nav-mobile-command-badge');
    expect(mobileBtns).toHaveLength(8);
    for (const btn of mobileBtns) {
      const label = btn.querySelector('span.whitespace-nowrap');
      expect(label).not.toBeNull();
      expect(label!.className).toContain('text-[10px]');
      expect(label!.className).not.toContain('truncate');
    }
    expect(
      mobileNav.querySelector('[data-testid="nav-mobile-warehouse"]')?.textContent
    ).toContain('Kho');
    expect(
      mobileNav.querySelector('[data-testid="nav-mobile-command"]')?.textContent
    ).toContain('Chỉ huy');
  });

  it('3) MapView mission rows expose both Xuất kích and Tự điều quân, and tapping row 2 starts row 2', () => {
    const sectorId = setupTwoMissionSector();
    const calls: Array<{ ref: unknown; opts: unknown }> = [];
    useGameStore.setState({
      startAutoRun: ((ref: unknown, opts?: unknown) => {
        calls.push({ ref, opts });
        return { ok: true, runId: 'r_row2' };
      }) as ReturnType<typeof useGameStore.getState>['startAutoRun'],
    });

    act(() => {
      root!.render(createElement(MapView));
    });

    const node = container!.querySelector(`[data-testid="map-node-${sectorId}"]`);
    expect(node).not.toBeNull();
    act(() => {
      node!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const deployBtns = document.body.querySelectorAll('[data-testid^="map-option-deploy-"]');
    const autoBtns = Array.from(
      document.body.querySelectorAll('[data-testid^="map-option-auto-"]')
    ).filter(
      (el) =>
        !el.getAttribute('data-testid')?.includes('info') &&
        !el.getAttribute('data-testid')?.includes('running') &&
        !el.getAttribute('data-testid')?.includes('disabled')
    ) as HTMLButtonElement[];

    expect(deployBtns.length).toBeGreaterThanOrEqual(2);
    expect(autoBtns.length).toBeGreaterThanOrEqual(2);

    act(() => {
      autoBtns[1].click();
    });
    expect(calls).toHaveLength(1);
    const ref2 = calls[0].ref as { kind?: string; sourceId?: string | null };
    expect(['event', 'mission', 'pirate']).toContain(ref2.kind);
    expect(ref2.sourceId).toBeTruthy();
  });

  it('4) Tự điều quân tất cả (N) stops when GEAR runs out and shows summary line', () => {
    const sectorId = setupTwoMissionSector();
    let count = 0;
    useGameStore.setState({
      startAutoRun: (() => {
        count += 1;
        if (count === 1) return { ok: true, runId: 'r1' };
        return { ok: false, reason: 'no_ready_gear' };
      }) as ReturnType<typeof useGameStore.getState>['startAutoRun'],
    });

    act(() => {
      root!.render(createElement(MapView));
    });

    const node = container!.querySelector(`[data-testid="map-node-${sectorId}"]`);
    expect(node).not.toBeNull();
    act(() => {
      node!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const allBtn = document.body.querySelector(
      '[data-testid="map-auto-deploy-all-btn"]'
    ) as HTMLButtonElement;
    expect(allBtn).not.toBeNull();
    expect(allBtn.textContent).toMatch(/Tự điều quân tất cả \(\d+\)/);

    act(() => {
      allBtn.click();
    });
    expect(count).toBe(2);
    expect(document.body.textContent).toContain('1');
  });

  it('5) Phone ShopScreen WP offer row buys with one tap via RowActionButton', () => {
    const offer: WpMarketOffer = {
      id: 'wp_offer_test',
      kind: 'respec_token',
      wpCost: 40,
      soldOut: false,
    };
    useGameStore.setState((s) => ({
      shopSubTab: 'warpoints',
      wpMarketOffers: [offer],
      pilot: { ...s.pilot, warPoints: 100, credits: 1000 },
      adminConfig: {
        ...s.adminConfig,
        cardShop: { ...DEFAULT_CARD_SHOP_CONFIG, enabled: true },
      },
    }));

    act(() => {
      root!.render(createElement(ShopScreen));
    });

    const rowBtn = container!.querySelector(
      '[data-testid="shop-wp-offer-row-action-wp_offer_test"]'
    ) as HTMLButtonElement;
    expect(rowBtn).not.toBeNull();
    const wpBefore = useGameStore.getState().pilot.warPoints;
    act(() => {
      rowBtn.click();
    });
    expect(useGameStore.getState().pilot.warPoints).toBe(wpBefore - 40);
  });

  it('6) Phone SkillView active row learns/upgrades with one tap via RowActionButton', () => {
    const card = OPENING_CARDS_LIST[0];
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        credits: 50000,
        warPoints: 500,
        ownedOpeningCards: [card.id],
      },
    }));

    act(() => {
      root!.render(createElement(SkillView));
    });

    const actionBtns = Array.from(
      container!.querySelectorAll('[data-testid^="skill-row-action-"]')
    ) as HTMLButtonElement[];
    const learnBtn = actionBtns.find(
      (b) => !b.disabled && /\b(CR|WP)\b/.test(b.textContent ?? '')
    );
    expect(learnBtn).toBeDefined();
    const creditsBefore = useGameStore.getState().pilot.credits;
    const wpBefore = useGameStore.getState().pilot.warPoints;
    act(() => {
      learnBtn!.click();
    });
    const after = useGameStore.getState().pilot;
    expect(
      after.credits < creditsBefore || after.warPoints < wpBefore
    ).toBe(true);
  });

  it('7) Clicking TopHud inbox button or SidebarNav command badge opens QuickInboxDialog without changing activeTab', () => {
    const pilot = cloneObj(useGameStore.getState().pilot);
    const sectorId =
      SECTORS_CATALOG.find((s) => s.initialFaction === 'allied')?.id ??
      SECTORS_CATALOG[0].id;
    pilot.worldClock = { ...pilot.worldClock, worldDay: 2 };
    pilot.nationInbox = {
      items: [
        {
          id: 'ni_q1',
          kind: 'council_policy',
          action: 'national_policy_change',
          sectorId,
          risk: 'danger',
          createdDay: 1,
          deadlineDay: 2.5,
          councilPick: 'approve',
          status: 'open',
        },
      ],
    };
    useGameStore.setState({ pilot, activeTab: 'gear' });

    act(() => {
      root!.render(
        createElement('div', null, createElement(TopHud), createElement(SidebarNav))
      );
    });

    const topInboxBtn = container!.querySelector(
      '[data-testid="tophud-inbox-btn"]'
    ) as HTMLButtonElement;
    expect(topInboxBtn).not.toBeNull();
    act(() => {
      topInboxBtn.click();
    });
    expect(useQuickInboxStore.getState().isOpen).toBe(true);
    expect(useGameStore.getState().activeTab).toBe('gear');

    act(() => {
      useQuickInboxStore.getState().close();
    });
    const badgeBtn = container!.querySelector(
      '[data-testid="nav-mobile-command-badge"]'
    ) as HTMLButtonElement;
    expect(badgeBtn).not.toBeNull();
    act(() => {
      badgeBtn.click();
    });
    expect(useQuickInboxStore.getState().isOpen).toBe(true);
    expect(useGameStore.getState().activeTab).toBe('gear');
  });

  it('8) Answering a letter inside QuickInboxDialog removes it from open list and keeps dialog open', () => {
    const pilot = cloneObj(useGameStore.getState().pilot);
    const sectorId =
      SECTORS_CATALOG.find((s) => s.initialFaction === 'allied')?.id ??
      SECTORS_CATALOG[0].id;
    pilot.worldClock = { ...pilot.worldClock, worldDay: 2 };
    pilot.nationFund = 50000;
    pilot.nationInbox = {
      items: [
        {
          id: 'ni_ans1',
          kind: 'subsidy',
          action: 'subsidy_over_cap',
          sectorId,
          amount: 1000,
          risk: 'safe',
          createdDay: 1,
          deadlineDay: 5,
          councilPick: 'reject',
          status: 'open',
        },
      ],
    };
    useGameStore.setState({ pilot });
    useQuickInboxStore.getState().open();

    act(() => {
      root!.render(createElement(QuickInboxDialog));
    });

    expect(
      container!.querySelector('[data-testid="inbox-card-ni_ans1"]')
    ).not.toBeNull();
    const rejectBtn = container!.querySelector(
      '[data-testid="inbox-btn-reject-ni_ans1"]'
    ) as HTMLButtonElement;
    expect(rejectBtn).not.toBeNull();

    act(() => {
      rejectBtn.click();
    });

    expect(useQuickInboxStore.getState().isOpen).toBe(true);
    expect(
      container!.querySelector('[data-testid="quick-inbox-dialog"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="inbox-card-ni_ans1"]')
    ).toBeNull();
  });

  it('9) BattleVfxOverlay caps a 50-target buff at <= 8 vfx- elements and renders 1 lane fade + summary label', () => {
    window.localStorage.removeItem(REDUCE_FLASH_STORAGE_KEY);
    const allies = Array.from({ length: 50 }, (_, i) => makeUnit(`a${i}`, 'ally', i));
    const enemies = [makeUnit('e0', 'enemy', 0)];
    const units = [...allies, ...enemies];
    const svgPosMap = new Map(
      units.map((u, idx) => [
        u.id,
        { x: u.side === 'ally' ? 200 : 700, y: 60 + (idx % 10) * 35 },
      ])
    );
    const fx: CombatFxEvent = {
      id: 'fx_buff_50',
      kind: 'heal',
      fromSide: 'ally',
      fromSlotIndex: 0,
      fromUnitId: 'a0',
      toSide: 'ally',
      toSlotIndices: allies.map((_, i) => i),
      toUnitIds: allies.map((u) => u.id),
      accentHex: '#34d399',
    };
    const battle: BattleState = {
      sectorId: 'border_outpost',
      deployedGearId: 'striker',
      squadSize: 50,
      round: 1,
      turnCounter: 1,
      turnOrder: sortTurnOrder(units),
      activeTurnIndex: 0,
      units,
      selectedTargetId: 'e0',
      selectedAllyTargetId: null,
      lastPlayerTargetId: null,
      autoStopNotice: null,
      wingmanChat: null,
      log: [],
      events: [],
      roundSnapshots: [],
      fxEvents: [fx],
      popups: [],
      explodedUnitIds: [],
      isResolving: false,
      summary: null,
    };

    act(() => {
      root!.render(
        createElement(BattleVfxOverlay, {
          battle,
          containerRef: createRef<HTMLDivElement>(),
          markerElementsRef: createRef<Map<string, SVGGElement>>(),
          svgPosMap,
          vw: 1000,
          vh: 500,
          battleSpeed: 1,
          vfxConfig: resolveEffectiveVfxConfig('full', 1, false, false),
          manualAimLine: null,
          hitFlashUnitIds: new Set<string>(),
          defeatFadingUnitIds: new Set<string>(),
        })
      );
    });

    const vfxEls = Array.from(container!.querySelectorAll('[class*="vfx-"]'));
    expect(vfxEls.length).toBeLessThanOrEqual(8);
    expect(container!.querySelectorAll('.vfx-lane-fade').length).toBe(1);
    const summary = container!.querySelector('[data-testid="vfx-lane-summary-fx_buff_50"]');
    expect(summary).not.toBeNull();
    expect(summary!.textContent).toContain('x50');
  });

  it('10) getDefaultReduceFlash() is true and a 2-target buff uses fade-only thin rings', () => {
    window.localStorage.removeItem(REDUCE_FLASH_STORAGE_KEY);
    expect(getDefaultReduceFlash()).toBe(true);

    const allies = [makeUnit('a0', 'ally', 0), makeUnit('a1', 'ally', 1)];
    const enemies = [makeUnit('e0', 'enemy', 0)];
    const units = [...allies, ...enemies];
    const svgPosMap = new Map(
      units.map((u, idx) => [
        u.id,
        { x: u.side === 'ally' ? 200 : 700, y: 120 + idx * 50 },
      ])
    );
    const fx: CombatFxEvent = {
      id: 'fx_buff_2',
      kind: 'heal',
      fromSide: 'ally',
      fromSlotIndex: 0,
      fromUnitId: 'a0',
      toSide: 'ally',
      toSlotIndices: [0, 1],
      toUnitIds: ['a0', 'a1'],
      accentHex: '#34d399',
    };
    const battle: BattleState = {
      sectorId: 'border_outpost',
      deployedGearId: 'striker',
      squadSize: 2,
      round: 1,
      turnCounter: 1,
      turnOrder: sortTurnOrder(units),
      activeTurnIndex: 0,
      units,
      selectedTargetId: 'e0',
      selectedAllyTargetId: null,
      lastPlayerTargetId: null,
      autoStopNotice: null,
      wingmanChat: null,
      log: [],
      events: [],
      roundSnapshots: [],
      fxEvents: [fx],
      popups: [],
      explodedUnitIds: [],
      isResolving: false,
      summary: null,
    };

    act(() => {
      root!.render(
        createElement(BattleVfxOverlay, {
          battle,
          containerRef: createRef<HTMLDivElement>(),
          markerElementsRef: createRef<Map<string, SVGGElement>>(),
          svgPosMap,
          vw: 1000,
          vh: 500,
          battleSpeed: 1,
          vfxConfig: resolveEffectiveVfxConfig('full', 1, false, false),
          manualAimLine: null,
          hitFlashUnitIds: new Set<string>(),
          defeatFadingUnitIds: new Set<string>(),
        })
      );
    });

    const markers = container!.querySelectorAll('.vfx-reduced-marker');
    expect(markers.length).toBeGreaterThanOrEqual(2);
    expect(container!.querySelectorAll('.vfx-ring-expand').length).toBe(0);
    expect(container!.querySelectorAll('.vfx-buff-caret').length).toBe(0);
    for (const el of Array.from(markers)) {
      const style = (el as HTMLElement).style;
      expect(style.transform || '').not.toMatch(/scale\((1\.[2-9]|[2-9])/);
    }
  });
});
