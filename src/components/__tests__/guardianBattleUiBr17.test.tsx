// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getMapNodes } from '../../data/maps';
import { initBaseLife } from '../../engine/baseLife';
import {
  DEFAULT_CAPITAL_GUARDIAN_CONFIG,
  DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS,
} from '../../engine/capitalGuardian';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { getSectorName, translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { BattleState, CombatUnit } from '../../types/game';
import { BattleRadarView, getMarkerShape } from '../BattleRadarView';
import { BattleScreen } from '../BattleScreen';
import { BattleUnitCard } from '../BattleUnitCard';
import { GuardianBanner } from '../GuardianBanner';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: overrides.row ?? 'front',
    formationCol: overrides.formationCol ?? 0,
    isPlayer: overrides.isPlayer ?? false,
    classId: 'striker',
    level: 20,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 2000,
      maxShield: 1000,
      maxSp: 100,
      speed: 90,
      attackPower: 150,
      defenseRating: 60,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 30,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
      ...overrides.derived,
    },
    hp: overrides.hp ?? 2000,
    shield: overrides.shield ?? 1000,
    sp: overrides.sp ?? 80,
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
    sectorId: 'enemy_capital',
    kind: 'assault',
    deployedGearId: 'striker',
    squadSize: 8 as BattleState['squadSize'],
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
    ...overrides,
  };
}

describe('TASK BR-17 — Thủ hộ battle UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 800,
    });
    const fresh = createFreshCampaignState('Chỉ huy', 'striker', () => 0.5);
    useGameStore.setState({
      ...useGameStore.getState(),
      language: 'vi',
      pilot: fresh.pilot,
      battle: null,
      screen: 'BATTLE',
      battleViewMode: 'card',
      autoBattleEnabled: false,
      skipAnimations: true,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('(a) guardian card spans 2 rows (1 column) and shows the 3 chips with the right texts', () => {
    const guardian = makeUnit('u_guardian', '[Thủ hộ Đế chế Zark]', 'enemy', {
      row: 'back',
      isBoss: true,
      isGuardian: true,
      displayClassLabel: 'Mẫu hạm',
      guardianAttackCount: 2,
      guardianOverlordMode: 'silver',
      level: 45,
      hp: 50000,
      shield: 20000,
      derived: {
        ...makeUnit('tmp', 'tmp', 'enemy').derived,
        maxHp: 100000,
        maxShield: 40000,
        maxSp: 100,
      },
    });
    const ally1 = makeUnit('u_ally_1', 'Pilot 1', 'ally', {
      isPlayer: true,
      row: 'front',
    });
    const enemyWing1 = makeUnit('u_enemy_1', 'Guard 1', 'enemy', { row: 'back' });
    const enemyWing2 = makeUnit('u_enemy_2', 'Guard 2', 'enemy', { row: 'back' });
    const battle = makeBattle([ally1, guardian, enemyWing1, enemyWing2], {
      round: 15,
    });

    useGameStore.setState({
      battle,
      battleViewMode: 'card',
    });

    // Standalone card check for exact chip texts and row-span-2 / non-col-span-2
    act(() => {
      root.render(
        createElement(BattleUnitCard, {
          unit: guardian,
          isActiveTurn: false,
          isTargeted: true,
          canTarget: true,
          exploding: false,
          skipAnimations: true,
          popups: [],
          round: 15,
        })
      );
    });

    const cardEl = container.querySelector(
      '[data-testid="unit-row-u_guardian"]'
    ) as HTMLElement | null;
    expect(cardEl).not.toBeNull();
    expect(cardEl?.getAttribute('data-guardian')).toBe('true');
    expect(cardEl?.className).toContain('row-span-2');
    expect(cardEl?.className).not.toContain('col-span-2');
    expect(cardEl?.style.gridRow).toBe('span 2');
    expect(cardEl?.textContent).toContain('[Thủ hộ Đế chế Zark]');
    expect(cardEl?.textContent).toContain('Mẫu hạm');

    const chipsBox = container.querySelector(
      '[data-testid="guardian-chips-u_guardian"]'
    ) as HTMLElement | null;
    expect(chipsBox?.className).toContain('flex-col');
    expect(
      container.querySelector('[data-testid="guardian-chip-multi-u_guardian"]')
        ?.textContent
    ).toBe('Đa mục tiêu ×3');
    // Default frenzy: startRound=10, firstPct=50, everyRounds=5, perStackPct=10 -> at R15: stacks=2, +60% công
    expect(
      container.querySelector('[data-testid="guardian-chip-frenzy-u_guardian"]')
        ?.textContent
    ).toBe('Cuồng bạo R2 +60% công');
    expect(
      container.querySelector(
        '[data-testid="guardian-chip-overlord-u_guardian"]'
      )?.textContent
    ).toBe('OVER LORD · SILVER MODE');

    // BattleScreen desktop 2-col card lane places guardian in 2-col grid with normal GEAR beside it
    act(() => {
      root.render(createElement(BattleScreen));
    });
    const laneGrid = container.querySelector(
      '[data-testid="card-unit-grid-enemy-back"]'
    ) as HTMLElement | null;
    expect(laneGrid).not.toBeNull();
    expect(laneGrid?.className).toContain('grid-cols-2');
  });

  it('(b) radar marker kind "guardian" for isGuardian, detail box shows name + chips', () => {
    const guardian = makeUnit('u_rad_guard', '[Thủ hộ Đế chế Zark]', 'enemy', {
      row: 'back',
      isBoss: true,
      isGuardian: true,
      displayClassLabel: 'Mẫu hạm',
      guardianAttackCount: 1,
      guardianOverlordMode: 'golden',
      level: 40,
      hp: 600,
      shield: 250,
      sp: 75,
      derived: {
        ...makeUnit('tmp', 'tmp', 'enemy').derived,
        maxHp: 1000,
        maxShield: 500,
        maxSp: 100,
      },
    });
    const ally = makeUnit('u_rad_ally', 'Chỉ huy', 'ally', {
      isPlayer: true,
      row: 'front',
    });
    const normalEnemy = makeUnit('u_rad_enemy', 'Interceptor 1', 'enemy', {
      row: 'front',
    });

    expect(getMarkerShape(guardian)).toBe('guardian');
    expect(getMarkerShape(ally)).toBe('player-hex');
    expect(getMarkerShape(normalEnemy)).toBe('enemy-diamond');

    const battle = makeBattle([ally, normalEnemy, guardian], { round: 10 });

    act(() => {
      root.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: ally.id,
          validBasicTargetIds: new Set([normalEnemy.id, guardian.id]),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          battleSpeed: 1,
          skipAnimations: true,
          autoBattleEnabled: false,
          onSelectEnemy: () => {},
          onSelectAlly: () => {},
          onInspectUnit: () => {},
        })
      );
    });

    expect(
      container.querySelector('[data-testid="radar-guardian-double-ring-outer-u_rad_guard"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="radar-guardian-label-u_rad_guard"]')
        ?.textContent
    ).toBe('Thủ hộ');
    expect(
      container.querySelector(
        '[data-testid="radar-guardian-mode-text-u_rad_guard"]'
      )?.textContent
    ).toBe('GOLDEN MODE');

    const guardianMarker = container.querySelector(
      '[data-testid="radar-unit-u_rad_guard"]'
    ) as SVGGElement | null;
    expect(guardianMarker).not.toBeNull();

    act(() => {
      guardianMarker!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const detailBox = container.querySelector(
      '[data-testid="radar-guardian-detail"]'
    );
    expect(detailBox).not.toBeNull();
    expect(detailBox?.textContent).toContain('[Thủ hộ Đế chế Zark]');
    expect(detailBox?.textContent).toContain('Mẫu hạm');
    expect(detailBox?.textContent).toContain('HP 60%');
    expect(detailBox?.textContent).toContain('Khiên 50%');
    expect(detailBox?.textContent).toContain('SP 75%');
    expect(detailBox?.textContent).toContain('Đa mục tiêu ×2');
    expect(detailBox?.textContent).toContain('Cuồng bạo R1 +50% công');
    expect(detailBox?.textContent).toContain('OVER LORD · GOLDEN MODE');
  });

  it('(c) entering GOLDEN MODE queues one banner with the flavour line', () => {
    vi.useFakeTimers();

    const guardianInitial = makeUnit(
      'u_ban_guard',
      '[Thủ hộ Đế chế Zark]',
      'enemy',
      {
        row: 'back',
        isGuardian: true,
        guardianOverlordMode: null,
      }
    );
    const initialBattle = makeBattle([guardianInitial], {
      round: 2,
      log: [],
    });

    act(() => {
      root.render(
        createElement(GuardianBanner, {
          battle: initialBattle,
          capitalGuardianCfg: DEFAULT_CAPITAL_GUARDIAN_CONFIG,
          durationMs: 3000,
        })
      );
    });
    expect(container.querySelector('[data-testid="guardian-banner"]')).toBeNull();

    const goldenBattle = makeBattle(
      [{ ...guardianInitial, guardianOverlordMode: 'golden' }],
      {
        round: 3,
        log: [
          {
            id: 'log_overlord_golden_1',
            round: 3,
            actorName: '[Thủ hộ Đế chế Zark]',
            actorSide: 'enemy',
            tag: 'SKILL',
            templateKey: 'log.guardianOverlordMode',
            params: {
              actorName: '[Thủ hộ Đế chế Zark]',
              modeName: 'GOLDEN MODE',
              modeTextVi: DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden.vi,
              modeTextEn: DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden.en,
            },
          },
        ],
      }
    );

    act(() => {
      root.render(
        createElement(GuardianBanner, {
          battle: goldenBattle,
          capitalGuardianCfg: DEFAULT_CAPITAL_GUARDIAN_CONFIG,
          durationMs: 3000,
        })
      );
    });

    const banners = container.querySelectorAll('[data-testid="guardian-banner"]');
    expect(banners).toHaveLength(1);
    const banner = banners[0] as HTMLElement;
    expect(banner.className).toContain('pointer-events-none');
    expect(
      container.querySelector('[data-testid="guardian-banner-title"]')
        ?.textContent
    ).toBe('OVER LORD · GOLDEN MODE');
    expect(
      container.querySelector('[data-testid="guardian-banner-flavour"]')
        ?.textContent
    ).toBe(DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden.vi);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(container.querySelector('[data-testid="guardian-banner"]')).toBeNull();
  });

  it('(d) Chuẩn bị trận step line text for a capital at 25%', () => {
    const fresh = createFreshCampaignState('Chỉ huy', 'striker', () => 0.5);
    const pilot = initBaseLife(fresh.pilot);
    const enemyCapitalNode = getMapNodes().find(
      (n) => n.baseType === 'capital' && n.initialFaction === 'hostile'
    );
    expect(enemyCapitalNode).toBeDefined();
    const capId = enemyCapitalNode!.id;
    const capState = pilot.baseStates?.[capId];
    expect(capState).toBeDefined();
    // Set capital HP and Shield to 25% (< 30% -> Báo động đỏ + Viện binh hoàng gia + Tử thủ)
    const pilotAt25 = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [capId]: {
          ...capState!,
          siegeHp: 250,
          siegeShield: 250,
          siegeMaxSnapshot: { hp: 1000, shield: 1000 },
          life: {
            ...capState!.life!,
            intelUntil: 999,
          },
        },
      },
    };

    const ally = makeUnit('u_pre_ally', 'Chỉ huy', 'ally', {
      isPlayer: true,
      row: 'front',
    });
    const enemyGuardian = makeUnit(
      'u_pre_guard',
      '[Thủ hộ Đế chế Zark]',
      'enemy',
      {
        row: 'back',
        isGuardian: true,
        displayClassLabel: 'Mẫu hạm',
      }
    );
    const battle = makeBattle([ally, enemyGuardian], {
      sectorId: capId,
      kind: 'assault',
      prestage: { active: true, appliedByUnit: {} },
    });

    const adminConfig = createDefaultAdminConfig();
    useGameStore.setState({
      pilot: pilotAt25,
      battle,
      adminConfig,
      language: 'vi',
    });

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle,
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t,
          onConfirm: () => {},
          pilot: pilotAt25,
        })
      );
    });

    const stepLine = container.querySelector(
      '[data-testid="prestage-capital-defense-line"]'
    );
    expect(stepLine).not.toBeNull();
    expect(stepLine?.textContent).toBe(
      `Thủ đô ${getSectorName('vi', capId)} · Báo động đỏ · Viện binh hoàng gia (+10 GEAR) · Tử thủ · Thủ hộ xuất trận`
    );
  });
});
