// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_SIEGE_CONFIG,
  sanitizeBaseSiegeConfig,
} from '../../engine/baseSiege';
import { advanceCampaignMonth, getBaseState } from '../../engine/mapWorld';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { BaseSiegeAdminBlock } from '../admin/BaseSiegeAdminBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function Harness() {
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  return createElement(BaseSiegeAdminBlock, {
    adminConfig,
    adminUpdateConfig,
  });
}

describe('TASK NPC-SIEGE-TOGGLE — Admin switch for monthly NPC base raids', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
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

  it('1) default & sanitizer: missing or garbage raid.enabled resolves to true, explicit false stays false', () => {
    expect(DEFAULT_BASE_SIEGE_CONFIG.raid.enabled).toBe(true);
    expect(sanitizeBaseSiegeConfig(undefined).raid.enabled).toBe(true);
    expect(
      sanitizeBaseSiegeConfig({
        raid: { shieldDamage: 400, hpDamage: 150 },
      }).raid.enabled
    ).toBe(true);
    expect(
      sanitizeBaseSiegeConfig({
        raid: {
          enabled: 'false' as unknown as boolean,
          shieldDamage: 400,
          hpDamage: 150,
        },
      }).raid.enabled
    ).toBe(true);
    expect(
      sanitizeBaseSiegeConfig({
        raid: { enabled: false, shieldDamage: 400, hpDamage: 150 },
      }).raid.enabled
    ).toBe(false);
  });

  it('2) raid.enabled true schedules a new raid along a hostile->allied lane', () => {
    const rawPilot = createFreshCampaignState('Tester', 'striker').pilot;
    const calmedStates = Object.fromEntries(
      Object.entries(rawPilot.baseStates).map(([id, st]) => [
        id,
        {
          ...st,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
        },
      ])
    );
    const pilot = { ...rawPilot, baseStates: calmedStates };
    const summary = advanceCampaignMonth(
      pilot,
      10,
      {
        ...DEFAULT_BASE_SIEGE_CONFIG,
        raid: { ...DEFAULT_BASE_SIEGE_CONFIG.raid, enabled: true },
      },
      null,
      () => 0.5
    );
    const attacked = Object.values(summary.pilot.baseStates).filter(
      (b) => b.faction === 'allied' && b.underAttack
    );
    expect(attacked.length).toBeGreaterThanOrEqual(1);
    expect(attacked[0].attackCountdownMonths).toBe(2);
  });

  it('3) raid.enabled false schedules no new raid and clears pending raids with no damage and no flip', () => {
    const basePilot = createFreshCampaignState('Tester', 'striker').pilot;
    const prevBorder = getBaseState(basePilot, 'border_outpost');
    const pilot = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        border_outpost: {
          ...prevBorder,
          faction: 'allied' as const,
          status: 'operational' as const,
          underAttack: true,
          attackCountdownMonths: 1,
          attackFromSectorId: 'shadow_gate',
          siegeShield: 0,
          siegeHp: 100,
          lastAttackedMonth: basePilot.campaignMonth,
        },
      },
    };

    const summary = advanceCampaignMonth(
      pilot,
      10,
      {
        ...DEFAULT_BASE_SIEGE_CONFIG,
        raid: { enabled: false, shieldDamage: 500, hpDamage: 200 },
      },
      null,
      () => 0.5
    );

    const afterBorder = getBaseState(summary.pilot, 'border_outpost');
    expect(afterBorder.faction).toBe('allied');
    expect(afterBorder.underAttack).toBe(false);
    expect(afterBorder.attackCountdownMonths).toBe(0);
    expect(afterBorder.attackFromSectorId).toBeNull();
    expect(afterBorder.siegeHp).toBe(100);
    expect(afterBorder.siegeShield).toBe(0);
    expect(summary.raidResults).toHaveLength(0);
    expect(summary.raidedSectorIds).toHaveLength(0);
    expect(summary.flippedSectorIds).toHaveLength(0);
    expect(
      Object.values(summary.pilot.baseStates).some(
        (b) => b.faction === 'allied' && b.underAttack
      )
    ).toBe(false);
  });

  it('4) Admin checkbox toggles adminConfig.baseSiege.raid.enabled, updates example text, and disables damage inputs', () => {
    act(() => {
      root.render(createElement(Harness));
    });

    const toggle = container.querySelector(
      '[data-testid="admin-base-siege-raid-enabled"]'
    ) as HTMLInputElement;
    const shdInput = container.querySelector(
      '[data-testid="admin-base-siege-raid-shieldDamage"]'
    ) as HTMLInputElement;
    const hpInput = container.querySelector(
      '[data-testid="admin-base-siege-raid-hpDamage"]'
    ) as HTMLInputElement;

    expect(toggle).not.toBeNull();
    expect(toggle.checked).toBe(true);
    expect(shdInput.disabled).toBe(false);
    expect(hpInput.disabled).toBe(false);
    expect(container.textContent).toContain(
      'Bật: mỗi tháng địch có thể báo tấn công 1 căn cứ giáp địch'
    );

    act(() => {
      toggle.click();
    });

    expect(useGameStore.getState().adminConfig.baseSiege?.raid.enabled).toBe(
      false
    );
    expect(toggle.checked).toBe(false);
    expect(shdInput.disabled).toBe(true);
    expect(hpInput.disabled).toBe(true);
    expect(container.textContent).toContain(
      'Tắt: địch không tấn công căn cứ của mình, cảnh báo đang có sẽ bị huỷ.'
    );

    act(() => {
      toggle.click();
    });
    expect(useGameStore.getState().adminConfig.baseSiege?.raid.enabled).toBe(
      true
    );
    expect(shdInput.disabled).toBe(false);
    expect(hpInput.disabled).toBe(false);
  });
});
