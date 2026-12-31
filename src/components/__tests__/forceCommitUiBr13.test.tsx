// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSectorById } from '../../data/maps';
import type { ForceCommitView } from '../../engine/forceCommit';
import type { BaseLifeState } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { BaseForcesTab } from '../base/BaseForcesTab';
import { BaseMissionsTab } from '../base/BaseMissionsTab';
import { ForceCommitPanel } from '../ForceCommitPanel';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeTestLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 50,
    traits: [],
    fund: 5000,
    garrison: { ready: 6, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setReactInputValue(input: HTMLInputElement, nextVal: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, nextVal);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function StoreBackedBaseMissionsTab({ sectorId }: { sectorId: string }) {
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const sector = getSectorById(sectorId);
  const baseState = pilot.baseStates[sectorId];
  return createElement(BaseMissionsTab, {
    sector,
    baseState,
    life: baseState.life!,
    pilot,
    adminConfig,
  });
}

function StoreBackedBaseForcesTab({ sectorId }: { sectorId: string }) {
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const sector = getSectorById(sectorId);
  const baseState = pilot.baseStates[sectorId];
  return createElement(BaseForcesTab, {
    sector,
    baseState,
    life: baseState.life!,
    pilot,
    adminConfig,
  });
}

describe('TASK BR-13 — Force commit, auto missions & base doctrine UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        baseStates: {
          ...s.pilot.baseStates,
          aegis_relay: {
            ...s.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeTestLife(),
          },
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

  it('(a) ForceCommitPanel rows + "6 GEAR ở nhà (đủ 50)"; enemy intel 0 shows only the total', () => {
    const view: ForceCommitView = {
      switchOn: true,
      sectorId: 'aegis_relay',
      kind: 'patrol',
      battleCeiling: 50,
      ally: {
        hasCommittingBase: true,
        nonBaseCount: 2,
        rows: [
          { sectorId: 'aegis_relay', group: 'local', count: 12, layer: 'base' },
          {
            sectorId: 'vanguard_bastion',
            group: 'orbital',
            count: 6,
            layer: 'nation',
          },
        ],
        totalRequested: 56,
        totalInBattle: 50,
        stayedHome: 6,
        battleCeiling: 50,
        stayedHomeTextVi: '6 GEAR ở nhà (đủ 50)',
        stayedHomeTextEn: '6 GEAR at home (at cap 50)',
        effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      },
      enemy: {
        hasCommittingBase: true,
        nonBaseCount: 0,
        rows: [
          {
            sectorId: 'iron_citadel',
            group: 'garrison',
            count: 10,
            layer: 'admin',
          },
          {
            sectorId: 'iron_citadel',
            group: 'patrol',
            count: 5,
            layer: 'commander',
          },
        ],
        totalRequested: 15,
        totalInBattle: 15,
        stayedHome: 0,
        battleCeiling: 50,
        stayedHomeTextVi: '',
        stayedHomeTextEn: '',
        effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      },
      effectiveFillOrder: ['local', 'fleet', 'garrison', 'orbital', 'patrol'],
      effectiveManagerAuto: {
        enabled: true,
        besiegedAvgPct: 70,
        shiftPoints: 20,
      },
    };

    act(() => {
      root.render(createElement(ForceCommitPanel, { view, intelLevel: 2 }));
    });

    const allyCol = container.querySelector('[data-testid="force-commit-ally-col"]')!;
    expect(allyCol.textContent).toContain('PHE TA 50 GEAR');
    expect(allyCol.textContent).toContain('Chỉ huy + hộ vệ');
    expect(allyCol.textContent).toContain('Quân tại chỗ');
    expect(allyCol.textContent).toContain('12 (Căn cứ)');
    expect(allyCol.textContent).toContain('Chi viện quỹ đạo');
    expect(allyCol.textContent).toContain('6 (Quốc gia)');
    expect(allyCol.textContent).toContain('6 GEAR ở nhà (đủ 50)');

    const enemyColIntel2 = container.querySelector(
      '[data-testid="force-commit-enemy-col"]'
    )!;
    expect(enemyColIntel2.textContent).toContain('PHE ĐỊCH 15 GEAR (theo tình báo)');
    expect(enemyColIntel2.textContent).toContain('Quân phòng thủ');
    expect(enemyColIntel2.textContent).toContain('10 (Đế quốc Valdros)');

    act(() => {
      root.render(createElement(ForceCommitPanel, { view, intelLevel: 0 }));
    });

    const enemyColIntel0 = container.querySelector(
      '[data-testid="force-commit-enemy-col"]'
    )!;
    expect(enemyColIntel0.textContent).toContain('~15 GEAR');
    expect(enemyColIntel0.textContent).not.toContain('Quân phòng thủ');
    expect(enemyColIntel0.textContent).not.toContain('Đế quốc Valdros');
  });

  it('(b) map option row "Tự điều quân" starts an auto run and the row switches to join mode', () => {
    const pilot = useGameStore.getState().pilot;
    const baseState = pilot.baseStates.aegis_relay;
    useGameStore.setState({
      pilot: {
        ...pilot,
        baseStates: {
          ...pilot.baseStates,
          aegis_relay: {
            ...baseState,
            life: {
              ...baseState.life!,
              garrison: { ready: 6, damagedUntil: [], restUntil: [] },
              patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
            },
          },
        },
      },
    });
    useGameStore.getState().selectSector('aegis_relay');

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>('[data-testid="map-node-aegis_relay"]')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const readiness = dialog.querySelector('[data-testid="map-base-readiness"]');
    expect(readiness?.textContent).toContain('Sẵn sàng');

    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    act(() => {
      patrolRow.click();
    });

    const autoBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-option-auto-patrol"]'
    );
    expect(autoBtn?.textContent).toContain('Tự điều quân');

    act(() => {
      autoBtn!.click();
    });

    const runs = useGameStore.getState().pilot.autoRuns ?? [];
    expect(runs.length).toBe(1);
    expect(runs[0].sectorId).toBe('aegis_relay');
    expect(runs[0].kind).toBe('patrol');

    expect(
      dialog.querySelector('[data-testid="map-option-auto-running-patrol"]')
        ?.textContent
    ).toContain('Đang tự điều quân');
    expect(
      dialog.querySelector('[data-testid="map-deploy-btn"]')?.textContent
    ).toContain('Tham chiến: Tuần tra');
  });

  it('(c) running auto run line text and its join button', () => {
    const joinSpy = vi.fn(() => true);
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      joinAutoRun: joinSpy,
      pilot: {
        ...pilot,
        autoRuns: [
          {
            id: 'ar_ui_1',
            sectorId: 'aegis_relay',
            faction: 'allied',
            kind: 'patrol',
            sourceId: null,
            forceRef: 'test',
            committedGroups: [
              { group: 'patrol', regularCount: 4, spareCount: 0, total: 4 },
            ],
            ourStart: 4,
            enemyStart: 3,
            enemyLevel: 2,
            rewardMult: 1,
            won: false,
            ourTotalLosses: 0,
            enemyTotalLosses: 0,
            round: 3,
            rounds: 5,
            hoursPerRound: 2,
            startedAtWorldDay: 1,
            nextRoundWorldDay: 2,
            ourLeft: 4,
            enemyLeft: 2,
            startedDay: 1,
          },
        ],
      },
    });
    useGameStore.getState().selectSector('aegis_relay');

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>('[data-testid="map-node-aegis_relay"]')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const runningBlock = dialog.querySelector(
      '[data-testid="map-running-autoruns"]'
    );
    expect(runningBlock?.textContent).toContain('Trận đang chạy (1)');
    expect(runningBlock?.textContent).toContain(
      '⚔ Tự tuần tra · 4v3 · lượt 3/5 · còn 50 giờ · còn 2 địch'
    );

    const joinBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-running-autorun-join-ar_ui_1"]'
    );
    expect(joinBtn?.textContent).toContain('Xuất kích');
    act(() => {
      joinBtn!.click();
    });
    expect(joinSpy).toHaveBeenCalledWith('ar_ui_1');
  });

  it('(d) base screen "Lệnh tự động" switch off -> setAutoOrder called with setBy commander, and "Không thời hạn" sends months null', () => {
    const origSetAutoOrder = useGameStore.getState().setAutoOrder;
    const setAutoOrderSpy = vi.fn(
      (
        sectorId: string,
        kind: 'patrol' | 'pirate',
        on: boolean,
        months: number | null
      ) => origSetAutoOrder(sectorId, kind, on, months)
    );
    useGameStore.setState({ setAutoOrder: setAutoOrderSpy });

    act(() => {
      root.render(
        createElement(StoreBackedBaseMissionsTab, { sectorId: 'aegis_relay' })
      );
    });

    const patrolSwitch = container.querySelector<HTMLButtonElement>(
      '[data-testid="auto-order-switch-patrol"]'
    )!;
    expect(patrolSwitch.getAttribute('aria-checked')).toBe('true');

    act(() => {
      patrolSwitch.click();
    });

    expect(setAutoOrderSpy).toHaveBeenCalledWith(
      'aegis_relay',
      'patrol',
      false,
      null
    );
    expect(
      useGameStore.getState().pilot.baseStates.aegis_relay.autoOrders?.patrol
        .setBy
    ).toBe('commander');
    expect(
      container.querySelector('[data-testid="auto-order-setby-patrol"]')
        ?.textContent
    ).toContain('Đặt bởi: Chỉ huy');

    const dur1m = container.querySelector<HTMLButtonElement>(
      '[data-testid="auto-order-dur-patrol-1"]'
    )!;
    act(() => {
      dur1m.click();
    });
    expect(setAutoOrderSpy).toHaveBeenLastCalledWith(
      'aegis_relay',
      'patrol',
      false,
      1
    );
    expect(
      container.querySelector('[data-testid="auto-order-remaining-patrol"]')
        ?.textContent
    ).toContain('còn 30 ngày');

    const durForever = container.querySelector<HTMLButtonElement>(
      '[data-testid="auto-order-dur-patrol-forever"]'
    )!;
    act(() => {
      durForever.click();
    });
    expect(setAutoOrderSpy).toHaveBeenLastCalledWith(
      'aegis_relay',
      'patrol',
      false,
      null
    );
  });

  it('(e) "Thế trận của căn cứ": ▼ moves a row and calls setBaseFillOrder, threshold edit calls setBaseManagerAuto, "Dùng cài đặt chung" clears the override', () => {
    const origSetFillOrder = useGameStore.getState().setBaseFillOrder;
    const origSetManagerAuto = useGameStore.getState().setBaseManagerAuto;
    const setFillSpy = vi.fn((sectorId: string, order) =>
      origSetFillOrder(sectorId, order)
    );
    const setAutoSpy = vi.fn((sectorId: string, partial) =>
      origSetManagerAuto(sectorId, partial)
    );
    useGameStore.setState({
      setBaseFillOrder: setFillSpy,
      setBaseManagerAuto: setAutoSpy,
    });

    act(() => {
      root.render(
        createElement(StoreBackedBaseForcesTab, { sectorId: 'aegis_relay' })
      );
    });

    expect(
      container.querySelector('[data-testid="forces-total-readiness"]')?.textContent
    ).toContain('GEAR');

    const downLocalBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="forces-fill-order-down-local"]'
    )!;
    act(() => {
      downLocalBtn.click();
    });
    expect(setFillSpy).toHaveBeenCalledWith('aegis_relay', [
      'fleet',
      'local',
      'garrison',
      'orbital',
      'patrol',
    ]);

    const thresholdInput = container.querySelector<HTMLInputElement>(
      '[data-testid="forces-doctrine-threshold-input"]'
    )!;
    act(() => {
      setReactInputValue(thresholdInput, '55');
    });
    expect(setAutoSpy).toHaveBeenCalledWith('aegis_relay', {
      besiegedAvgPct: 55,
    });
    expect(
      container.querySelector('[data-testid="forces-doctrine-threshold-example"]')
        ?.textContent
    ).toContain('55%');

    const useSharedBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="forces-doctrine-use-shared-btn"]'
    )!;
    act(() => {
      useSharedBtn.click();
    });
    expect(setAutoSpy).toHaveBeenCalledWith('aegis_relay', null);
    expect(
      useGameStore.getState().pilot.baseStates.aegis_relay.forceCommit
        ?.managerAuto
    ).toBeUndefined();
  });
});
