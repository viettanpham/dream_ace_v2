// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as mapsData from '../../data/maps';
import { cloneDefaultEvents } from '../../data/events';
import { formatSerializedEventModifiers } from '../../engine/events';
import { useGameStore } from '../../store/useGameStore';
import { formatEventModifiersWords } from '../../utils/eventUi';
import { AdminPanel } from '../AdminPanel';
import { EventsAdminBlock } from '../admin/EventsAdminBlock';
import { ThreatAdminBlock } from '../admin/ThreatAdminBlock';
import { ADMIN_SECTION_META } from '../admin/adminSectionMeta';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value'
  )!.set!;
  setter.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK THREAT-1c — Threat Admin UI, Events editor enemy-only targets & modifier phrasing', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('ThreatTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({ events: cloneDefaultEvents() });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('1) switches write enemyCountEnabled, enemyGearEnabled, and alert.enabled to adminConfig.threat (and search finds "Cảnh giác")', () => {
    expect(ADMIN_SECTION_META.threat.tab).toBe('campaign');
    expect(ADMIN_SECTION_META.threat.group).toBe('world');

    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });
    const searchInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-search-input"]'
    )!;
    act(() => {
      setInputValue(searchInput, 'Cảnh giác');
    });
    expect(container!.textContent).toContain('Cảnh giác & sức mạnh địch');
    act(() => {
      setInputValue(searchInput, '');
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
        .click();
    });
    const threatToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-threat"]'
    )!;
    expect(threatToggle).not.toBeNull();
    expect(threatToggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      threatToggle.click();
    });

    const swCount = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-enemy-count-switch"]'
    )!;
    const swGear = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-enemy-gear-switch"]'
    )!;
    const swAlert = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-alert-switch"]'
    )!;

    expect(swCount.checked).toBe(true);
    expect(swGear.checked).toBe(true);
    expect(swAlert.checked).toBe(true);

    act(() => {
      swCount.click();
      swGear.click();
      swAlert.click();
    });

    const saved = useGameStore.getState().adminConfig.threat!;
    expect(saved.enemyCountEnabled).toBe(false);
    expect(saved.enemyGearEnabled).toBe(false);
    expect(saved.alert.enabled).toBe(false);
  });

  it('2) status line shows below-tier hint initially and Mức 2 for a pilot with 7 captured bases', () => {
    act(() => {
      root!.render(createElement(ThreatAdminBlock));
    });

    expect(
      container!.querySelector('[data-testid="admin-threat-status"]')!.textContent
    ).toContain('Chưa tới mức 1 (cần 3 căn cứ)');

    const realNodes = mapsData.getMapNodes();
    const syntheticNodes = [
      ...realNodes.map((n) => ({ ...n, initialFaction: 'hostile' as const })),
      {
        ...realNodes[0],
        id: 'syn_base_a',
        initialFaction: 'hostile' as const,
      },
      {
        ...realNodes[0],
        id: 'syn_base_b',
        initialFaction: 'hostile' as const,
      },
      {
        ...realNodes[0],
        id: 'syn_base_c',
        initialFaction: 'hostile' as const,
      },
    ];
    vi.spyOn(mapsData, 'getMapNodes').mockReturnValue(syntheticNodes);

    const pilot = useGameStore.getState().pilot!;
    const baseStates = { ...pilot.baseStates };
    for (const node of syntheticNodes.slice(0, 7)) {
      baseStates[node.id] = {
        ...(baseStates[node.id] ?? { faction: 'hostile' }),
        faction: 'allied',
      };
    }

    act(() => {
      useGameStore.setState({ pilot: { ...pilot, baseStates } });
    });

    expect(
      container!.querySelector('[data-testid="admin-threat-status"]')!.textContent
    ).toBe('Anh đã chiếm 7 căn cứ → Mức 2: +20% tàu, GEAR +2');
  });

  it('3) adding a tier row then editing minBases keeps rows sorted, and Events editor locks side to enemy with OFF warning', () => {
    act(() => {
      root!.render(createElement(ThreatAdminBlock));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-threat-add-tier"]')!
        .click();
    });

    let tiers = useGameStore.getState().adminConfig.threat!.alert.tiers;
    expect(tiers).toHaveLength(5);
    expect(tiers.map((t) => t.minBases)).toEqual([3, 6, 10, 15, 18]);

    const newRowMinInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-threat-tier-min-4"]'
    )!;
    act(() => {
      setInputValue(newRowMinInput, '4');
    });

    tiers = useGameStore.getState().adminConfig.threat!.alert.tiers;
    expect(tiers.map((t) => t.minBases)).toEqual([3, 4, 6, 10, 15]);

    // Events editor: switch modifier target to enemyGear while enemyGearEnabled is OFF
    act(() => {
      const curThreat = useGameStore.getState().adminConfig.threat!;
      useGameStore.getState().adminUpdateConfig({
        threat: { ...curThreat, enemyGearEnabled: false },
      });
    });
    const storeState = useGameStore.getState();
    act(() => {
      root!.render(
        createElement(EventsAdminBlock, {
          adminConfig: storeState.adminConfig,
          adminUpdateConfig: storeState.adminUpdateConfig,
        })
      );
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-create-btn"]')!
        .click();
    });

    if (
      !container!.querySelector('[data-testid="admin-event-mod-target-0"]')
    ) {
      act(() => {
        container!
          .querySelector<HTMLButtonElement>('[data-testid="admin-event-add-mod"]')!
          .click();
      });
    }

    const targetSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-event-mod-target-0"]'
    )!;
    act(() => {
      setSelectValue(targetSelect, 'enemyGear');
    });

    const sideSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-event-mod-side-0"]'
    )!;
    expect(sideSelect.value).toBe('enemy');
    expect(sideSelect.disabled).toBe(true);

    const warn = container!.querySelector(
      '[data-testid="admin-event-mod-off-warn-0"]'
    );
    expect(warn?.textContent).toContain(
      'Chỉ số này đang TẮT ở mục Cảnh giác & sức mạnh địch'
    );
  });

  it('4) enemyGear prints "+2 cấp GEAR địch" (never "+2%") and enemyCount prints "+20% tàu địch" in chips & logs', () => {
    const serialized = formatSerializedEventModifiers(
      'enemyGear:2:enemy,enemyCount:20:enemy',
      'vi'
    );
    expect(serialized).toBe('+2 cấp GEAR địch, +20% tàu địch');
    expect(serialized).not.toContain('+2%');

    const words = formatEventModifiersWords(
      [
        { target: 'enemyGear', percent: 2, side: 'enemy' },
        { target: 'enemyCount', percent: 20, side: 'enemy' },
      ],
      'vi'
    );
    expect(words).toBe('+2 cấp GEAR địch, +20% tàu địch');
    expect(words).not.toContain('+2%');
  });
});
