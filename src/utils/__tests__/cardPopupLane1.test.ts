import { describe, expect, it } from 'vitest';
import {
  CARD_POPUP_INSET_PX,
  CARD_POPUP_ZONE_SLOTS,
  CARD_POPUP_ZONES,
  createCardPopupQueueState,
  DEFAULT_CARD_POPUP_FONT_MAX_PX,
  DEFAULT_CARD_POPUP_FONT_MIN_PX,
  DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
  DEFAULT_CARD_POPUP_LANE_MAP,
  DEFAULT_CARD_POPUP_LANES_ENABLED,
  estimatePopupBoxSize,
  getCardPopupFontSizePx,
  getCardPopupLaneKind,
  pickCardPopupEndPoint,
  pickCardPopupStartPoint,
  resolveCardPopupConfig,
  syncCardPopupQueue,
} from '../cardPopupQueue';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('POPUP-LANE-1 zones, lane routing & value font sizing', () => {
  it('1) getCardPopupLaneKind classifies the 6 kinds and SP/unknown = null', () => {
    expect(getCardPopupLaneKind({ tone: 'damage', text: '-240' })).toBe('hpLoss');
    expect(getCardPopupLaneKind({ tone: 'crit', text: 'CRIT -420' })).toBe('hpLoss');
    expect(getCardPopupLaneKind({ tone: 'heal', text: '+90 HP' })).toBe('hpGain');
    expect(getCardPopupLaneKind({ tone: 'damage', text: 'SHD -80' })).toBe('shieldLoss');
    expect(getCardPopupLaneKind({ tone: 'shield', text: '-40 SHD' })).toBe('shieldLoss');
    expect(getCardPopupLaneKind({ tone: 'shield', text: '+60 SHD' })).toBe('shieldGain');
    expect(getCardPopupLaneKind({ tone: 'buff', text: 'ATK +20%' })).toBe('buff');
    expect(getCardPopupLaneKind({ tone: 'status', text: 'DEF -15%' })).toBe('debuff');
    expect(getCardPopupLaneKind({ tone: 'buff', text: '+25 SP' })).toBeNull();
    expect(getCardPopupLaneKind({ tone: 'buff', text: '+20 SP +30 SHD' })).toBeNull();
    expect(getCardPopupLaneKind({ tone: 'evade', text: 'EVADED' })).toBeNull();
    expect(getCardPopupLaneKind({ tone: 'damage', text: 'GOD 0' })).toBeNull();
  });

  it('2) pickCardPopupEndPoint with a lane rectangle always lands inside it and inside the card', () => {
    const w = 240;
    const h = 84;
    const box = { width: 32, height: 16 };
    for (const slot of CARD_POPUP_ZONE_SLOTS) {
      if (slot === 'random') continue;
      const rect = CARD_POPUP_ZONES[slot];
      const rng = createSeededRng(42 + slot.length);
      for (let i = 0; i < 8; i++) {
        const pt = pickCardPopupEndPoint({}, w, h, [], box, rng, rect);
        expect(pt.x).toBeGreaterThanOrEqual(rect.xMin * w - 0.01);
        expect(pt.x).toBeLessThanOrEqual(rect.xMax * w + 0.01);
        expect(pt.y).toBeGreaterThanOrEqual(rect.yMin * h - 0.01);
        expect(pt.y).toBeLessThanOrEqual(rect.yMax * h + 0.01);
        expect(pt.x - box.width / 2).toBeGreaterThanOrEqual(CARD_POPUP_INSET_PX - 0.01);
        expect(pt.x + box.width / 2).toBeLessThanOrEqual(w - CARD_POPUP_INSET_PX + 0.01);
        expect(pt.y - box.height / 2).toBeGreaterThanOrEqual(CARD_POPUP_INSET_PX - 0.01);
        expect(pt.y + box.height / 2).toBeLessThanOrEqual(h - CARD_POPUP_INSET_PX + 0.01);
      }
    }
  });

  it('3) lanes disabled produces exact same start and end points as legacy for the same rng', () => {
    const popups = [
      { id: 'p1', unitId: 'u1', text: '-180', tone: 'damage' as const },
      { id: 'p2', unitId: 'u1', text: '+50 HP', tone: 'heal' as const },
      { id: 'p3', unitId: 'u1', text: 'ATK +20%', tone: 'buff' as const },
    ];
    const cfg = resolveCardPopupConfig({ cardPopupLanesEnabled: false, cardPopupStaggerMs: 0 });
    const queued = syncCardPopupQueue(
      createCardPopupQueueState(),
      popups,
      1000,
      { ...cfg, maxHp: 1000 },
      { width: 240, height: 84 },
      createSeededRng(777)
    );

    const legacyRng = createSeededRng(777);
    const activeEndPoints: { x: number; y: number }[] = [];
    queued.active.forEach((item) => {
      const expectedStart = pickCardPopupStartPoint(item.popup, 240, 84, legacyRng);
      const expectedEnd = pickCardPopupEndPoint(
        { widthPct: cfg.zoneWidthPct, heightPct: cfg.zoneHeightPct },
        240,
        84,
        activeEndPoints,
        estimatePopupBoxSize(item.popup, 'vi', {
          startScalePct: cfg.startScalePct,
          endScalePct: cfg.endScalePct,
          fontPx: getCardPopupFontSizePx(item.popup, cfg, 1000),
        }),
        legacyRng
      );
      activeEndPoints.push(expectedEnd);
      expect(item.startPoint).toEqual(expectedStart);
      expect(item.endPoint).toEqual(expectedEnd);
    });
  });

  it('4) size by magnitude: min / normal / max, crit one step up capped at max, no number = normal', () => {
    const cfg = { fontMinPx: 14, fontNormalPx: 18, fontMaxPx: 27 };
    expect(getCardPopupFontSizePx({ tone: 'damage', text: '-20' }, cfg, 1000)).toBe(14);
    expect(getCardPopupFontSizePx({ tone: 'damage', text: '-100' }, cfg, 1000)).toBe(18);
    expect(getCardPopupFontSizePx({ tone: 'damage', text: '-300' }, cfg, 1000)).toBe(27);
    expect(getCardPopupFontSizePx({ tone: 'buff', text: 'ATK +5%' }, cfg, 1000)).toBe(14);
    expect(getCardPopupFontSizePx({ tone: 'buff', text: 'ATK +15%' }, cfg, 1000)).toBe(18);
    expect(getCardPopupFontSizePx({ tone: 'status', text: 'DEF -35%' }, cfg, 1000)).toBe(27);
    expect(getCardPopupFontSizePx({ tone: 'status', text: 'SILENCED' }, cfg, 1000)).toBe(18);
    expect(getCardPopupFontSizePx({ tone: 'crit', text: '-20' }, cfg, 1000)).toBe(18);
    expect(getCardPopupFontSizePx({ tone: 'crit', text: '-100' }, cfg, 1000)).toBe(27);
    expect(getCardPopupFontSizePx({ tone: 'crit', text: '-350' }, cfg, 1000)).toBe(27);
  });

  it('5) resolveCardPopupConfig defaults and sanitizes min <= normal <= max', () => {
    const defaults = resolveCardPopupConfig(null);
    expect(defaults.lanesEnabled).toBe(DEFAULT_CARD_POPUP_LANES_ENABLED);
    expect(defaults.laneMap).toEqual(DEFAULT_CARD_POPUP_LANE_MAP);
    expect(defaults.fontMinPx).toBe(DEFAULT_CARD_POPUP_FONT_MIN_PX);
    expect(defaults.fontNormalPx).toBe(DEFAULT_CARD_POPUP_FONT_NORMAL_PX);
    expect(defaults.fontMaxPx).toBe(DEFAULT_CARD_POPUP_FONT_MAX_PX);

    const clamped = resolveCardPopupConfig({
      cardPopupFontMinPx: 2,
      cardPopupFontNormalPx: 18,
      cardPopupFontMaxPx: 27,
    });
    expect(clamped.fontMinPx).toBe(6);
    expect(clamped.fontNormalPx).toBe(18);
    expect(clamped.fontMaxPx).toBe(27);

    const monotonic = resolveCardPopupConfig({
      cardPopupFontMinPx: 24,
      cardPopupFontNormalPx: 16,
      cardPopupFontMaxPx: 20,
    });
    expect(monotonic.fontMinPx).toBe(24);
    expect(monotonic.fontNormalPx).toBe(24);
    expect(monotonic.fontMaxPx).toBe(24);
  });
});
