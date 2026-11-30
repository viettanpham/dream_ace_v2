// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FORMATION_CONFIG } from '../../data/formationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { SquadFormationUnit } from '../../types/game';
import { FormationEditor } from '../FormationEditor';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK FORMATION-CAP-b — FormationEditor minimum-per-row notice', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Commander', 'striker');
    useGameStore.getState().setLanguage('vi');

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

  it('1) mins 1-1-1 and an all-front squad -> amber banner with Middle and Back shortfalls + auto-arrange button', () => {
    useGameStore.getState().adminUpdateConfig({
      formation: {
        ...DEFAULT_FORMATION_CONFIG,
        rowMinimums: { front: 1, middle: 1, back: 1 },
      },
    });
    const allFrontSquad: SquadFormationUnit[] = (
      useGameStore.getState().pilot.squadFormation ?? []
    ).map((u, idx) => ({
      ...u,
      row: 'front',
      formationCol: idx,
    }));
    useGameStore.setState((s) => ({
      pilot: { ...s.pilot, squadFormation: allFrontSquad },
    }));

    act(() => {
      root.render(createElement(FormationEditor));
    });

    const banner = container.querySelector(
      '[data-testid="formation-min-shortfall-banner"]'
    );
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Hàng Giữa cần 1 (đang 0)');
    expect(banner?.textContent).toContain('Hàng Sau cần 1 (đang 0)');
    expect(
      container.querySelector('[data-testid="row-capacity-middle"]')?.className
    ).toContain('amber');
    expect(
      container.querySelector('[data-testid="row-min-middle"]')?.textContent
    ).toContain('tối thiểu 1');

    const autoBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="formation-min-auto-arrange-btn"]'
    );
    expect(autoBtn).not.toBeNull();
    expect(autoBtn?.className).toContain('min-h-[44px]');
    expect(autoBtn?.textContent).toContain('Tự xếp đội hình');

    act(() => {
      autoBtn!.click();
    });
    expect(
      container.querySelector('[data-testid="formation-min-shortfall-banner"]')
    ).toBeNull();
  });

  it('2) 2 ships with mins 1-1-1 already at front 1 + middle 1 -> banner info line, no button', () => {
    useGameStore.getState().adminUpdateConfig({
      formation: {
        ...DEFAULT_FORMATION_CONFIG,
        rowMinimums: { front: 1, middle: 1, back: 1 },
      },
    });
    const twoShips: SquadFormationUnit[] = [
      {
        id: 'ally_player',
        name: 'Commander',
        callsign: 'Lead-1',
        classId: 'striker',
        isPlayer: true,
        row: 'front',
        formationCol: 0,
      },
      {
        id: 'ally_npc_1',
        name: 'Iris',
        callsign: 'Wing-1',
        classId: 'support',
        isPlayer: false,
        row: 'middle',
        formationCol: 0,
      },
    ];
    useGameStore.setState((s) => ({
      pilot: { ...s.pilot, squadFormation: twoShips },
    }));

    act(() => {
      root.render(createElement(FormationEditor));
    });

    const banner = container.querySelector(
      '[data-testid="formation-min-shortfall-banner"]'
    );
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Hàng Sau cần 1 (đang 0)');
    expect(
      container.querySelector(
        '[data-testid="formation-min-shortfall-under-squad"]'
      )?.textContent
    ).toContain('Đội chỉ có 2 tàu nên chưa đủ; tự xếp điền Tiền → Trung → Hậu.');
    expect(
      container.querySelector('[data-testid="formation-min-auto-arrange-btn"]')
    ).toBeNull();
  });

  it('3) mins 0-0-0 -> no banner and no "tối thiểu" text', () => {
    useGameStore.getState().adminUpdateConfig({
      formation: {
        ...DEFAULT_FORMATION_CONFIG,
        rowMinimums: { front: 0, middle: 0, back: 0 },
      },
    });

    act(() => {
      root.render(createElement(FormationEditor));
    });

    expect(
      container.querySelector('[data-testid="formation-min-shortfall-banner"]')
    ).toBeNull();
    expect(container.textContent).not.toContain('tối thiểu');
    expect(container.querySelector('[data-testid="row-min-front"]')).toBeNull();
    expect(container.querySelector('[data-testid="row-min-middle"]')).toBeNull();
    expect(container.querySelector('[data-testid="row-min-back"]')).toBeNull();
  });
});
