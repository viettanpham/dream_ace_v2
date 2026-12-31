// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getSectorById } from '../../data/maps';
import {
  DEFAULT_AUTO_MISSIONS_CONFIG,
  finalizeAutoMissionRun,
} from '../../engine/autoMissions';
import { initBaseLife } from '../../engine/baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import {
  getForceCommitView,
  planBattleForceCommit,
  sanitizeBaseForceCommit,
} from '../../engine/forceCommit';
import { createDefaultAdminConfig } from '../../engine/migration';
import { createDefaultPilotAccount } from '../../engine/stats';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AutoMissionRun, BaseLifeState } from '../../types/game';
import { BaseBuildingsTab } from '../base/BaseBuildingsTab';
import { BaseMissionsTab } from '../base/BaseMissionsTab';
import { MapView, registerBaseScreen } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 12000,
    supply: 80,
    score: 55,
    traits: [],
    fund: 5000,
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 2, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK BASE-UI-2b — Per-source %, auto button state, mission history, building descriptions', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    registerBaseScreen(true);
    const s = useGameStore.getState();
    s.resetCampaign();
    s.startCampaign('Commander', 'striker');
    s.setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.missions = true;
    baseLife.switches.buildings = true;
    baseLife.switches.garrison = true;
    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
        autoMissions: {
          ...DEFAULT_AUTO_MISSIONS_CONFIG,
          switchOn: true,
        },
      },
    }));

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('(1) fillPct clamps to 0-100 and 0 skips that source', () => {
    const clean = sanitizeBaseForceCommit({
      fillPct: {
        local: 150,
        garrison: -25,
        orbital: 0,
        fleet: 65.6,
        patrol: 100,
      },
    });
    expect(clean?.fillPct).toEqual({
      local: 100,
      garrison: 0,
      orbital: 0,
      fleet: 66,
      patrol: 100,
    });

    const sectorId = 'aegis_relay';
    const admin = createDefaultAdminConfig();
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.garrison = true;
    lifeCfg.switches.chiVien = false;
    admin.baseLife = lifeCfg;
    admin.maxUnitsPerSide = 50;

    let pilot = createDefaultPilotAccount('Commander', 'striker');
    pilot = initBaseLife(pilot, lifeCfg, undefined, 'seed-fillpct', 1);
    const baseState = pilot.baseStates![sectorId];
    pilot = {
      ...pilot,
      squadFormation: (pilot.squadFormation ?? []).filter((u) => u.isPlayer),
      hiredWingman: null,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...baseState,
          forceCommit: {
            fillPct: {
              local: 0,
              garrison: 100,
              fleet: 0,
              orbital: 0,
              patrol: 0,
            },
          },
          life: makeLife({
            localSquad: { ready: 10, damagedUntil: [], restUntil: [] },
            garrison: { ready: 4, damagedUntil: [], restUntil: [] },
            support: { ready: 0, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const plan = planBattleForceCommit({
      pilot,
      adminConfig: admin,
      sectorId,
      kind: 'patrol',
      allyNonBaseCount: 1,
    });
    const localRow = plan.ally.rows.find((r) => r.group === 'local');
    expect(localRow?.count ?? 0).toBe(0);
    expect(plan.ally.totalCommitted).toBeGreaterThan(0);
  });

  it('(2) planBattleForceCommit with 70% takes floor(ready * 0.7) and matches getForceCommitView', () => {
    const sectorId = 'aegis_relay';
    const admin = createDefaultAdminConfig();
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.garrison = true;
    lifeCfg.switches.chiVien = false;
    admin.baseLife = lifeCfg;
    admin.maxUnitsPerSide = 50;

    let pilot = createDefaultPilotAccount('Commander', 'striker');
    pilot = initBaseLife(pilot, lifeCfg, undefined, 'seed-70pct', 1);
    const baseState = pilot.baseStates![sectorId];
    pilot = {
      ...pilot,
      squadFormation: (pilot.squadFormation ?? []).filter((u) => u.isPlayer),
      hiredWingman: null,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...baseState,
          forceCommit: {
            fillPct: {
              local: 70,
              garrison: 0,
              fleet: 0,
              orbital: 0,
              patrol: 0,
            },
          },
          life: makeLife({
            localSquad: { ready: 9, damagedUntil: [], restUntil: [] }, // floor(9 * 0.7) = 6
            garrison: { ready: 5, damagedUntil: [], restUntil: [] },
            support: { ready: 0, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const testAdmin: typeof admin = {
      ...admin,
      forceCommit: {
        ...admin.forceCommit!,
        rows: {
          ...admin.forceCommit!.rows,
          local: {
            ...admin.forceCommit!.rows.local,
            patrol: 100,
          },
        },
      },
    };

    const plan = planBattleForceCommit({
      pilot,
      adminConfig: testAdmin,
      sectorId,
      kind: 'patrol',
      allyNonBaseCount: 1,
    });
    const localRow = plan.ally.rows.find((r) => r.group === 'local');
    expect(localRow?.count).toBe(6);

    const view = getForceCommitView(pilot, sectorId, 'patrol', testAdmin);
    const viewLocal = view.ally.rows.find((r) => r.group === 'local');
    expect(viewLocal?.count).toBe(6);
    expect(view.ally.totalInBattle).toBe(1 + 6);
  });

  it('(3) MapView auto button is disabled at 0 ready GEAR with reason, deploy works, and "Ta N" shows real count', () => {
    const sectorId = 'aegis_relay';

    act(() => {
      useGameStore.setState((st) => {
        const bs = st.pilot.baseStates?.[sectorId] ?? {
          faction: 'allied' as const,
          control: 100,
          defense: 2,
          upgrades: 0,
        };
        return {
          pilot: {
            ...st.pilot,
            squadFormation: (st.pilot.squadFormation ?? []).filter(
              (u) => u.isPlayer
            ),
            hiredWingman: null,
            baseStates: {
              ...st.pilot.baseStates,
              [sectorId]: {
                ...bs,
                faction: 'allied',
                underAttack: false,
                life: makeLife({
                  localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
                  garrison: { ready: 0, damagedUntil: [], restUntil: [] },
                  support: { ready: 0, damagedUntil: [], restUntil: [] },
                  patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
                }),
              },
            },
          },
        };
      });
      useGameStore.getState().selectSector(sectorId);
    });

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>(`[data-testid="map-node-${sectorId}"]`)!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;

    const autoBtn = dialog.querySelector(
      '[data-testid="map-option-auto-patrol"]'
    ) as HTMLButtonElement | null;
    expect(autoBtn).not.toBeNull();
    expect(autoBtn?.disabled).toBe(true);

    const reasonEl = dialog.querySelector(
      '[data-testid="map-option-auto-disabled-reason-patrol"]'
    );
    expect(reasonEl?.textContent).toBe(
      'Không có GEAR sẵn sàng (đang sửa / phi công nghỉ)'
    );

    const deployBtn = dialog.querySelector(
      '[data-testid="map-deploy-btn"]'
    ) as HTMLButtonElement | null;
    expect(deployBtn?.disabled).toBe(false);

    const rowEl = dialog.querySelector(
      '[data-testid="map-option-row-patrol"]'
    );
    // 1 player + 5 starter commander escort GEAR (CMDR-1c) when base has 0 ready GEAR
    expect(rowEl?.textContent).toContain('Ta 6 ·');
  });

  it('(4) finalizeAutoMissionRun keeps last 10 autoRunHistory newest-first and BaseMissionsTab renders them', () => {
    const admin = createDefaultAdminConfig();
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    admin.baseLife = lifeCfg;
    admin.autoMissions = {
      ...DEFAULT_AUTO_MISSIONS_CONFIG,
      switchOn: true,
    };

    const sectorId = 'aegis_relay';
    let pilot = createDefaultPilotAccount('Commander', 'striker');
    pilot = initBaseLife(pilot, lifeCfg, undefined, 'seed-history', 1);

    const sector = getSectorById(sectorId)!;
    for (let i = 1; i <= 12; i++) {
      const run: AutoMissionRun = {
        id: `auto_${i}`,
        sectorId,
        faction: 'allied',
        kind: i % 2 === 0 ? 'patrol' : 'mission',
        missionKind: i % 2 === 0 ? undefined : 'ho_tong',
        forceRef: '',
        committedGroups: [],
        ourStart: 4,
        enemyStart: 3,
        enemyLevel: 1,
        rewardMult: 1,
        won: i % 3 !== 0,
        ourTotalLosses: i % 3 === 0 ? 4 : 1,
        enemyTotalLosses: i % 3 === 0 ? 2 : 3,
        round: 2,
        rounds: 2,
        hoursPerRound: 2,
        startedAtWorldDay: i,
        nextRoundWorldDay: i,
        ourLeft: i % 3 === 0 ? 0 : 3,
        enemyLeft: i % 3 === 0 ? 1 : 0,
        startedDay: i,
      };
      const fin = finalizeAutoMissionRun(pilot, run, i, admin);
      pilot = fin.pilot;
    }

    const history = pilot.baseStates?.[sectorId]?.autoRunHistory ?? [];
    expect(history).toHaveLength(10);
    expect(history[0].day).toBe(12);
    expect(history[9].day).toBe(3);

    act(() => {
      root.render(
        createElement(BaseMissionsTab, {
          sector,
          baseState: {
            ...pilot.baseStates![sectorId],
            autoRunHistory: history,
          },
          life: pilot.baseStates![sectorId].life!,
          pilot,
          adminConfig: admin,
        })
      );
    });

    expect(
      container.querySelector('[data-testid="base-missions-history-heading"]')
        ?.textContent
    ).toBe('Lịch sử nhiệm vụ (10)');
    expect(
      container.querySelector('[data-testid="base-missions-history-row-0"]')
        ?.textContent
    ).toContain('Ngày 13');
  });

  it('(5) Building description i18n keys exist in vi & en without "—" and render in build dialog', () => {
    const keys = [
      'baseScreen.buildings.desc.mo_rong',
      'baseScreen.buildings.desc.doanh_trai',
      'baseScreen.buildings.desc.ben_gear_du_phong',
    ] as const;

    for (const key of keys) {
      const viStr = translate('vi', key);
      const enStr = translate('en', key);
      expect(viStr.trim().length).toBeGreaterThan(10);
      expect(enStr.trim().length).toBeGreaterThan(10);
      expect(viStr).not.toBe('—');
      expect(enStr).not.toBe('—');
    }

    const sectorId = 'aegis_relay';
    const sector = getSectorById(sectorId)!;
    const state = useGameStore.getState();
    const baseState = state.pilot.baseStates![sectorId];
    const life = makeLife({
      tier: 3,
      fund: 20000,
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    });

    act(() => {
      root.render(
        createElement(BaseBuildingsTab, {
          sector,
          baseState,
          life,
          pilot: state.pilot,
          adminConfig: state.adminConfig,
        })
      );
    });

    // khu_dan_cu is a NO_SLOT_BUILDING_ID, so usedSlots is 0
    const addBtn = container.querySelector(
      '[data-testid="building-empty-add-btn-0"]'
    ) as HTMLButtonElement | null;
    expect(addBtn).not.toBeNull();
    act(() => {
      addBtn!.click();
    });

    for (const id of ['mo_rong', 'doanh_trai', 'ben_gear_du_phong']) {
      const desc = container.querySelector(
        `[data-testid="build-dialog-desc-${id}"]`
      )?.textContent;
      expect(desc).toBeTruthy();
      expect(desc).not.toBe('—');
      expect(desc).toContain('Ví dụ');
    }
  });
});
