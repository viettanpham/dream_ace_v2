// @vitest-environment jsdom
import { createElement } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FRAME_FX_CONFIG,
  sanitizeFrameFxConfig,
  sanitizeFrameFxFontScalePct,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { ActiveStatusEffect, BaseRuntimeState } from '../../types/game';
import {
  DEFAULT_CARD_POPUP_FONT_MAX_PX,
  DEFAULT_CARD_POPUP_FONT_MIN_PX,
  DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
  getCardPopupFontSizePx,
} from '../../utils/cardPopupQueue';
import {
  BUILTIN_STATUS_DISPLAY_DEFAULTS,
  getStatusChipGeometry,
  resolveStatusChipSizeSpec,
} from '../../utils/statusDisplayPrefs';
import { BattleStatusStrip } from '../BattleStatusStrip';
import { computeFramePopupMetrics } from '../BattleUnitFrame';
import { computeStatusChipSpan, FixedStatusArea } from '../FixedStatusArea';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK R6 — TEXT-SIZE-1 + FrameFx fontScalePct + BATTLE-STATUS', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    useGameStore.getState().setLanguage('vi');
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
  });

  it('1) chip size small/medium/large geometry values match TEXT-SIZE-1 specs', () => {
    expect(BUILTIN_STATUS_DISPLAY_DEFAULTS.statusChipSize).toBe('small');

    const smallSm = getStatusChipGeometry('sm', 'A', 'small');
    const smallBar = getStatusChipGeometry('bar', 'A', 'small');
    const medSm = getStatusChipGeometry('sm', 'A', 'medium');
    const largeSm = getStatusChipGeometry('sm', 'A', 'large');

    // medium = today's size (32 frame, 20 glyph, 13 text)
    expect(medSm.framePx).toBe(32);
    expect(medSm.glyphPx).toBe(20);
    expect(medSm.valueFontPx).toBe(13);

    // small = ~30 frame (bar ~26), ~16 glyph, text <= unit-name font (12px)
    expect(smallSm.framePx).toBe(30);
    expect(smallBar.framePx).toBe(26);
    expect(smallSm.glyphPx).toBe(16);
    expect(smallSm.valueFontPx).toBeLessThanOrEqual(12);

    // large = ~15% bigger than medium
    expect(largeSm.framePx).toBeGreaterThanOrEqual(36);
    expect(largeSm.glyphPx).toBeGreaterThanOrEqual(22);
    expect(largeSm.valueFontPx).toBeGreaterThan(medSm.valueFontPx);
    expect(resolveStatusChipSizeSpec('sm', 'large').boxPx).toBe(largeSm.framePx);
  });

  it('2) FixedStatusArea shows 2 chips per row and a long chip takes a full row', () => {
    expect(computeStatusChipSpan(90, 260)).toBe(1);
    expect(computeStatusChipSpan(180, 260)).toBe(2);

    const statuses: ActiveStatusEffect[] = [
      {
        type: 'atk_up',
        magnitude: 0.15,
        turnsRemaining: 2,
      },
      {
        type: 'eva_up',
        magnitude: 0.25,
        turnsRemaining: 3,
      },
      {
        type: 'registry_effect',
        registryId: 'IMM_CONTROL',
        magnitude: 1,
        turnsRemaining: 2,
      },
    ];

    act(() => {
      root!.render(
        createElement(FixedStatusArea, {
          statuses,
          rows: 2,
          chipSize: 'small',
          fallbackWidthPx: 260,
          showLabels: true,
          rootTestId: 'r6-status-area',
          chipTestIdPrefix: 'r6-chip',
        })
      );
    });

    const area = container!.querySelector('[data-testid="r6-status-area"]');
    expect(area?.getAttribute('data-status-grid-cols')).toBe('2');

    const chips = [0, 1, 2].map(
      (idx) =>
        container!.querySelector(`[data-testid="r6-chip-${idx}"]`) as HTMLElement
    );
    const longChip = chips.find((c) =>
      c?.textContent?.includes('Miễn khống chế')
    );
    const shortChips = chips.filter((c) => c !== longChip);

    expect(longChip?.getAttribute('data-chip-span')).toBe('2');
    expect(shortChips).toHaveLength(2);
    for (const sc of shortChips) {
      expect(sc?.getAttribute('data-chip-span')).toBe('1');
    }
  });

  it('3) frameFx.fontScalePct defaults to 65 and sanitizes to 0-100 while card popup fonts stay 14/18/27', () => {
    expect(DEFAULT_FRAME_FX_CONFIG.fontScalePct).toBe(65);
    expect(sanitizeFrameFxConfig(undefined).fontScalePct).toBe(65);
    expect(sanitizeFrameFxConfig({ mediumMode: 'float' }).fontScalePct).toBe(65);
    expect(sanitizeFrameFxFontScalePct(-25)).toBe(0);
    expect(sanitizeFrameFxFontScalePct(0)).toBe(0);
    expect(sanitizeFrameFxFontScalePct(180)).toBe(100);
    expect(sanitizeFrameFxFontScalePct('bad')).toBe(65);

    const metrics = computeFramePopupMetrics(180, 18, 100, 110, 65);
    expect(Math.round(metrics.fontPx)).toBe(12);

    // Card-popup font defaults stay unchanged (14 / 18 / 27)
    expect(DEFAULT_CARD_POPUP_FONT_MIN_PX).toBe(14);
    expect(DEFAULT_CARD_POPUP_FONT_NORMAL_PX).toBe(18);
    expect(DEFAULT_CARD_POPUP_FONT_MAX_PX).toBe(27);
    expect(
      getCardPopupFontSizePx({ text: '-120', tone: 'damage' })
    ).toBe(18);
  });

  it('4) BattleStatusStrip renders assault wins-left & defence siege text and hides for pirate event', () => {
    const siegeCfg = {
      byType: {
        outpost: { maxShield: 100, maxHp: 100 },
        colony: { maxShield: 100, maxHp: 100 },
        relay: { maxShield: 100, maxHp: 100 },
        shipyard: { maxShield: 100, maxHp: 100 },
        fortress: { maxShield: 100, maxHp: 100 },
        capital: { maxShield: 100, maxHp: 100 },
      },
    };
    const enemyBase: BaseRuntimeState = {
      faction: 'hostile',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: true,
      attackCountdownMonths: 1,
      attackFromSectorId: 'sec_1',
      siegeShield: 80,
      siegeHp: 90,
    };

    act(() => {
      root!.render(
        createElement(BattleStatusStrip, {
          variant: 'phone',
          enabled: true,
          battleKind: 'assault',
          round: 7,
          baseName: 'Tiền đồn A',
          baseState: enemyBase,
          baseType: 'outpost',
          baseSiegeCfg: siegeCfg,
          winsToCaptureOverride: 2,
        })
      );
    });

    const assaultStrip = container!.querySelector(
      '[data-testid="battle-status-strip"]'
    );
    expect(assaultStrip).not.toBeNull();
    expect(assaultStrip!.textContent).toContain(
      'Vòng 7 · Thủ đang hơn · Cần thắng thêm 2 trận để chiếm'
    );

    const alliedBase: BaseRuntimeState = {
      faction: 'allied',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: true,
      attackCountdownMonths: 1,
      attackFromSectorId: 'sec_2',
      siegeShield: 60,
      siegeHp: 90,
    };
    act(() => {
      root!.render(
        createElement(BattleStatusStrip, {
          variant: 'desktop',
          enabled: true,
          battleKind: 'defend',
          round: 7,
          baseName: 'Tiền đồn A',
          baseState: alliedBase,
          baseType: 'outpost',
          baseSiegeCfg: siegeCfg,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="battle-status-strip"]')
        ?.textContent
    ).toContain('Vòng 7 · Căn cứ Tiền đồn A: khiên 60% · HP 90%');

    // Hidden for pirate event battle
    act(() => {
      root!.render(
        createElement(BattleStatusStrip, {
          variant: 'phone',
          enabled: true,
          battleKind: 'event',
          round: 3,
          baseName: 'Hải tặc',
          baseState: enemyBase,
          baseType: 'outpost',
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="battle-status-strip"]')
    ).toBeNull();
  });
});
