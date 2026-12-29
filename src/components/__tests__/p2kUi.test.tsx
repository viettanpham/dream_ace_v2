// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { getMapNodes } from '../../data/maps';
import { createInitialBattleState } from '../../engine/combatInit';
import { fireCruiseMissile } from '../../engine/cruiseMissile';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import { getHopDistance } from '../../engine/frontline';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { translate } from '../../i18n';
import type {
  AdminConfig,
  BaseLifeState,
  PilotAccount,
} from '../../types/game';
import { BuildingCard } from '../base/BuildingCard';
import { CruiseMissileCard } from '../base/CruiseMissileCard';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function mount(element: React.ReactElement) {
  if (!container) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(element);
  });
}

function byTestId(id: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${id}"]`);
}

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

function makeBaseLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 1000,
    garrison: { ready: 20, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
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

describe('P2K PART D — UI (BuildingCard, PrestageDialog, CruiseMissileCard)', () => {
  it('1) BuildingCard shows unlocked combat skill effect now and locked tier-III text', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const def = DEFAULT_BASE_BUILDINGS.find((b) => b.id === 'thap_laser')!;
    const tVi = (
      key: Parameters<typeof translate>[1],
      params?: Record<string, string | number>
    ) => translate('vi', key, params);

    // Level 2 => bac 1: #1 Lưới phòng thủ unlocked (+5% DEF), #2 Hỏa lực hỗ trợ locked ("mở ở bậc III")
    mount(
      <BuildingCard
        buildingId="thap_laser"
        def={def}
        inst={{ id: 'thap_laser', level: 2, doneDay: null }}
        check={{
          ok: true,
          cost: 1000,
          nmCost: 0,
          wpCost: 0,
          days: 10,
          bac: 1,
          isBacStep: false,
        }}
        jobAlloc={undefined}
        rawWorldDay={10}
        estimatedTotalDays={10}
        isAllied={true}
        isPinned={false}
        baseType="outpost"
        baseCombatSkillsCfg={admin.baseCombatSkills}
        lang="vi"
        locale="vi-VN"
        t={tVi}
        reasonText={null}
        onAction={vi.fn()}
        onCancel={vi.fn()}
        onPin={vi.fn()}
      />
    );

    const skill1 = byTestId('building-combat-skill-thap_laser-1')!;
    const skill2 = byTestId('building-combat-skill-thap_laser-2')!;
    expect(skill1.textContent).toContain('Kỹ năng chiến đấu:');
    expect(skill1.textContent).toContain('[Lưới phòng thủ]');
    expect(skill1.textContent).toContain('5%');
    expect(skill2.textContent).toContain('[Hỏa lực hỗ trợ]');
    expect(skill2.textContent).toContain('mở ở bậc III');

    // Level 7 => bac 3: both #1 (+9% DEF) and #2 (25% chance) unlocked!
    mount(
      <BuildingCard
        buildingId="thap_laser"
        def={def}
        inst={{ id: 'thap_laser', level: 7, doneDay: null }}
        check={{
          ok: true,
          cost: 1000,
          nmCost: 0,
          wpCost: 0,
          days: 10,
          bac: 3,
          isBacStep: false,
        }}
        jobAlloc={undefined}
        rawWorldDay={10}
        estimatedTotalDays={10}
        isAllied={true}
        isPinned={false}
        baseType="outpost"
        baseCombatSkillsCfg={admin.baseCombatSkills}
        lang="vi"
        locale="vi-VN"
        t={tVi}
        reasonText={null}
        onAction={vi.fn()}
        onCancel={vi.fn()}
        onPin={vi.fn()}
      />
    );
    const skill1L7 = byTestId('building-combat-skill-thap_laser-1')!;
    const skill2L7 = byTestId('building-combat-skill-thap_laser-2')!;
    expect(skill1L7.textContent).toContain('9%');
    expect(skill2L7.textContent).toContain('25%');
    expect(skill2L7.textContent).not.toContain('mở ở bậc III');
  });

  it('2) PrestageDialog shows enemy base skill count only at intel 0 and skill names at intel >= 1', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const fresh = createFreshCampaignState('Pilot', 'striker');
    const nodes = getMapNodes();
    const targetNode = nodes.find((n) => n.baseType !== 'capital')!;
    const neighborNode = nodes.find(
      (n) => n.id !== targetNode.id && getHopDistance(targetNode.id, n.id) === 1
    )!;

    // Make all bases neutral except targetNode (hostile with thap_laser L7 => #1 + #2) -> intel 0!
    const neutralBaseStates = Object.fromEntries(
      Object.entries(fresh.pilot.baseStates).map(([id, bs]) => [
        id,
        { ...bs, faction: 'neutral' as const },
      ])
    );
    const basePilot: PilotAccount = {
      ...fresh.pilot,
      unlockedSectorIds: [],
      baseStates: {
        ...neutralBaseStates,
        [targetNode.id]: {
          ...(neutralBaseStates[targetNode.id] ?? {
            faction: 'hostile',
            status: 'operational',
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
          }),
          faction: 'hostile',
          status: 'operational',
          life: makeBaseLife({
            buildings: [{ id: 'thap_laser', level: 7, doneDay: null }],
          }),
        },
      },
    };
    expect(getEnemyIntelLevel(basePilot, targetNode.id)).toBe(0);

    const battle = createInitialBattleState(
      basePilot,
      targetNode.id,
      () => 0.5,
      undefined,
      admin,
      'assault'
    );
    expect(battle.baseCombatSkills?.skills.length).toBe(2);

    const tVi = (
      key: Parameters<typeof translate>[1],
      params?: Record<string, string | number>
    ) => translate('vi', key, params);

    mount(
      <PrestageDialog
        battle={battle}
        supplyRows={[]}
        adminConfig={admin}
        autoLoopActive={false}
        lang="vi"
        t={tVi}
        pilot={basePilot}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const enemyLine0 = byTestId('prestage-base-skills-enemy')!;
    expect(enemyLine0).not.toBeNull();
    expect(enemyLine0.textContent).toContain('2 kỹ năng');
    expect(enemyLine0.textContent).not.toContain('Lưới phòng thủ');
    expect(enemyLine0.textContent).not.toContain('Hỏa lực hỗ trợ');

    // Now make adjacent neighbor allied => intel >= 1 => skill names appear
    const intel1Pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [neighborNode.id]: {
          ...(basePilot.baseStates[neighborNode.id] ?? {
            faction: 'allied',
            status: 'operational',
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
          }),
          faction: 'allied',
          status: 'operational',
        },
      },
    };
    expect(getEnemyIntelLevel(intel1Pilot, targetNode.id)).toBeGreaterThanOrEqual(1);

    mount(
      <PrestageDialog
        battle={battle}
        supplyRows={[]}
        adminConfig={admin}
        autoLoopActive={false}
        lang="vi"
        t={tVi}
        pilot={intel1Pilot}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const enemyLine1 = byTestId('prestage-base-skills-enemy')!;
    expect(enemyLine1.textContent).toContain('Lưới phòng thủ');
    expect(enemyLine1.textContent).toContain('Hỏa lực hỗ trợ');
  });

  it('3) CruiseMissileCard [Phóng] lists only in-range enemy targets and fires on confirm', () => {
    const admin: AdminConfig = createDefaultAdminConfig();
    const fresh = createFreshCampaignState('Pilot', 'striker');
    const nodes = getMapNodes();

    let fromNode = nodes[0];
    let nearNode = nodes[1];
    let farNode = nodes[2];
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
        fromNode = a;
        nearNode = near;
        farNode = far;
        break;
      }
    }

    // Set all bases neutral except fromNode (allied with ten_lua_hanh_trinh L9), nearNode (hostile), farNode (hostile)
    const pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: Object.fromEntries(
        Object.entries(fresh.pilot.baseStates).map(([id, bs]) => [
          id,
          { ...bs, faction: 'neutral' as const },
        ])
      ),
    };
    pilot.baseStates[fromNode.id] = {
      ...(pilot.baseStates[fromNode.id] ?? {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      }),
      faction: 'allied',
      status: 'operational',
      life: makeBaseLife({
        nmStock: 10000,
        buildings: [{ id: 'ten_lua_hanh_trinh', level: 9, doneDay: null }],
      }),
    };
    pilot.baseStates[nearNode.id] = {
      ...(pilot.baseStates[nearNode.id] ?? {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      }),
      faction: 'hostile',
      status: 'operational',
      life: makeBaseLife({ buildings: [] }),
    };
    pilot.baseStates[farNode.id] = {
      ...(pilot.baseStates[farNode.id] ?? {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      }),
      faction: 'hostile',
      status: 'operational',
      life: makeBaseLife({ buildings: [] }),
    };

    const tVi = (
      key: Parameters<typeof translate>[1],
      params?: Record<string, string | number>
    ) => translate('vi', key, params);

    const onLaunch = vi.fn((fromId: string, targetId: string) =>
      fireCruiseMissile(pilot, fromId, targetId, 10, admin, {
        rng: () => 0.99,
        requireAllied: true,
      })
    );

    mount(
      <CruiseMissileCard
        pilot={pilot}
        sectorId={fromNode.id}
        baseState={pilot.baseStates[fromNode.id]}
        worldDay={10}
        adminConfig={admin}
        lang="vi"
        locale="vi-VN"
        t={tVi}
        onLaunch={onLaunch}
      />
    );

    expect(byTestId('cruise-missile-status')?.textContent).toContain('Sẵn sàng');
    act(() => {
      byTestId('cruise-launch-open-btn')!.click();
    });

    // Only nearNode is listed; farNode (> 2 hops) is excluded!
    expect(byTestId(`cruise-target-row-${nearNode.id}`)).not.toBeNull();
    expect(byTestId(`cruise-target-row-${farNode.id}`)).toBeNull();

    // Select nearNode -> confirm -> fires!
    act(() => {
      byTestId(`cruise-target-row-${nearNode.id}`)!.click();
    });
    expect(byTestId('cruise-confirm-panel')).not.toBeNull();
    act(() => {
      byTestId('cruise-confirm-btn')!.click();
    });

    expect(onLaunch).toHaveBeenCalledTimes(1);
    expect(onLaunch).toHaveBeenCalledWith(fromNode.id, nearNode.id);
    expect(byTestId('cruise-launch-feedback')?.textContent).toContain(
      'Tên lửa đã đánh trúng'
    );
  });
});
