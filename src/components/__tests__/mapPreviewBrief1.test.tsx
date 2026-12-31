// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_ENEMY_LEVEL_CONFIG,
  getEnemyLevelBand,
} from '../../engine/enemyLevel';
import { useGameStore } from '../../store/useGameStore';
import { levelConClass } from '../../utils/levelCon';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK BRIEF-1 — Battle preview card in the map briefing', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().selectSector('border_outpost');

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

  it('1) levelConClass returns the exact Tailwind classes at every threshold', () => {
    expect(levelConClass(5)).toBe('text-red-400');
    expect(levelConClass(8)).toBe('text-red-400');
    expect(levelConClass(4)).toBe('text-orange-400');
    expect(levelConClass(3)).toBe('text-orange-400');
    expect(levelConClass(2)).toBe('text-slate-100');
    expect(levelConClass(0)).toBe('text-slate-100');
    expect(levelConClass(-2)).toBe('text-slate-100');
    expect(levelConClass(-3)).toBe('text-slate-400');
    expect(levelConClass(-4)).toBe('text-slate-400');
    expect(levelConClass(-5)).toBe('text-sky-400');
    expect(levelConClass(-9)).toBe('text-sky-400');
  });

  it('2) getEnemyLevelBand resolves boss, pirate, and mission/event -> assault ranges', () => {
    const bossBand = getEnemyLevelBand('assault', DEFAULT_ENEMY_LEVEL_CONFIG, {
      hasBoss: true,
    });
    expect(bossBand).toEqual({ min: 5, max: 10, mid: 8 });

    const pirateBand = getEnemyLevelBand('event', DEFAULT_ENEMY_LEVEL_CONFIG, {
      sourceId: 'pir_1',
    });
    expect(pirateBand).toEqual({ min: -3, max: 4, mid: 1 });

    const eventBand = getEnemyLevelBand('event', DEFAULT_ENEMY_LEVEL_CONFIG);
    const missionBand = getEnemyLevelBand('mission', DEFAULT_ENEMY_LEVEL_CONFIG);
    expect(eventBand).toEqual({ min: 0, max: 5, mid: 3 });
    expect(missionBand).toEqual({ min: 0, max: 5, mid: 3 });
  });

  it('3) clicking a battle option row selects it and shows its inline preview card only under the selected row', () => {
    useGameStore.getState().selectSector('aegis_relay');
    act(() => {
      root.render(createElement(MapView));
    });

    const aegisNode = container.querySelector<SVGGElement>(
      '[data-testid="map-node-aegis_relay"]'
    )!;
    act(() => {
      aegisNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    const defendRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-defend"]'
    )!;
    // Default selected is defend (pickDefaultBattle)
    expect(defendRow.getAttribute('aria-checked')).toBe('true');
    expect(patrolRow.getAttribute('aria-checked')).toBe('false');
    expect(dialog.querySelector('[data-testid="map-option-preview-defend"]')).not.toBeNull();
    expect(dialog.querySelector('[data-testid="map-option-preview-patrol"]')).toBeNull();

    // Selecting patrol moves the preview directly under patrol only
    act(() => {
      patrolRow.click();
    });
    expect(patrolRow.getAttribute('aria-checked')).toBe('true');
    expect(defendRow.getAttribute('aria-checked')).toBe('false');
    expect(dialog.querySelector('[data-testid="map-option-preview-defend"]')).toBeNull();
    const patrolPreview = dialog.querySelector(
      '[data-testid="map-option-preview-patrol"]'
    );
    expect(patrolPreview).not.toBeNull();
    expect(patrolRow.textContent).toContain('Ta ');
    expect(patrolRow.textContent).toContain('Địch ');
    expect(patrolPreview?.textContent).toContain('Đội hình:');
    expect(patrolPreview?.textContent).toContain('Thưởng ước tính:');

    // Selecting defend switches back; only one preview exists at a time
    act(() => {
      defendRow.click();
    });
    expect(patrolRow.getAttribute('aria-checked')).toBe('false');
    expect(dialog.querySelector('[data-testid="map-option-preview-patrol"]')).toBeNull();
    expect(defendRow.getAttribute('aria-checked')).toBe('true');
    expect(dialog.querySelector('[data-testid="map-option-preview-defend"]')).not.toBeNull();
  });

  it('4) clicking the single footer deploy button launches the selected assault battle', () => {
    act(() => {
      root.render(createElement(MapView));
    });

    const borderNode = container.querySelector<SVGGElement>(
      '[data-testid="map-node-border_outpost"]'
    )!;
    act(() => {
      borderNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const assaultRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-assault"]'
    )!;
    const deployBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-deploy-btn"]'
    )!;
    expect(assaultRow.getAttribute('aria-checked')).toBe('true');
    expect(dialog.querySelector('[data-testid="map-option-deploy-assault"]')).toBeNull();
    expect(dialog.querySelector('[data-testid="map-option-preview-assault"]')).not.toBeNull();

    act(() => {
      deployBtn.click();
    });

    const musterConfirmBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="muster-confirm-btn"]'
    );
    if (musterConfirmBtn) {
      act(() => {
        musterConfirmBtn.click();
      });
    }

    expect(useGameStore.getState().battle?.kind).toBe('assault');
  });
});
