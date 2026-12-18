import { describe, expect, it } from 'vitest';
import {
  capCardPopupFontToBox,
  CARD_POPUP_CENTER_JITTER_PX,
  CARD_POPUP_INSET_PX,
  CARD_POPUP_ZONE_SLOTS,
  CARD_POPUP_ZONES,
  createCardPopupQueueState,
  DEFAULT_CARD_POPUP_END_SCALE_PCT,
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
  sanitizeCardPopupFlightDir,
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
          fontPx: capCardPopupFontToBox(
            item.popup,
            'vi',
            getCardPopupFontSizePx(item.popup, cfg, 1000),
            240,
            cfg.endScalePct
          ),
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

  it('6) POPUP-LANE-2 out: lane popup start is within +-6px of card center and inside card for left/right slots', () => {
    const w = 240;
    const h = 84;
    for (const slot of ['z2', 'z5R'] as const) {
      const rng = createSeededRng(101 + slot.length);
      for (let i = 0; i < 8; i++) {
        const pt = pickCardPopupStartPoint(
          { tone: 'damage', text: '-120' },
          w,
          h,
          rng,
          CARD_POPUP_INSET_PX,
          slot,
          'out'
        );
        expect(Math.abs(pt.x - w / 2)).toBeLessThanOrEqual(CARD_POPUP_CENTER_JITTER_PX + 0.01);
        expect(Math.abs(pt.y - h / 2)).toBeLessThanOrEqual(CARD_POPUP_CENTER_JITTER_PX + 0.01);
        expect(pt.x).toBeGreaterThanOrEqual(CARD_POPUP_INSET_PX);
        expect(pt.x).toBeLessThanOrEqual(w - CARD_POPUP_INSET_PX);
        expect(pt.y).toBeGreaterThanOrEqual(CARD_POPUP_INSET_PX);
        expect(pt.y).toBeLessThanOrEqual(h - CARD_POPUP_INSET_PX);
      }
    }
  });

  it('7) POPUP-LANE-2 in: start is on left edge for left slot and right edge for right slot', () => {
    const w = 240;
    const h = 84;
    const leftStart = pickCardPopupStartPoint(
      { tone: 'buff', text: 'ATK +15%' },
      w,
      h,
      createSeededRng(11),
      CARD_POPUP_INSET_PX,
      'z2',
      'in'
    );
    expect(leftStart.edge).toBe('left');
    expect(leftStart.x).toBe(CARD_POPUP_INSET_PX);

    const rightStart = pickCardPopupStartPoint(
      { tone: 'damage', text: '-150' },
      w,
      h,
      createSeededRng(12),
      CARD_POPUP_INSET_PX,
      'z5R',
      'in'
    );
    expect(rightStart.edge).toBe('right');
    expect(rightStart.x).toBe(w - CARD_POPUP_INSET_PX);
  });

  it('8) POPUP-LANE-2 no-lane SP & lanes-disabled match legacy in both modes; unknown flightDir resolves to out', () => {
    const w = 240;
    const h = 84;
    const spPop = { id: 'sp1', unitId: 'u1', text: '+25 SP', tone: 'buff' as const };
    for (const dir of ['out', 'in'] as const) {
      const legacyStart = pickCardPopupStartPoint(spPop, w, h, createSeededRng(303));
      const queuedSp = syncCardPopupQueue(
        createCardPopupQueueState(),
        [spPop],
        1000,
        { ...resolveCardPopupConfig({ cardPopupLanesEnabled: true, cardPopupFlightDir: dir }), maxHp: 1000 },
        { width: w, height: h },
        createSeededRng(303)
      );
      expect(queuedSp.active[0]?.startPoint).toEqual(legacyStart);

      const dmgPop = { id: 'd1', unitId: 'u1', text: '-100', tone: 'damage' as const };
      const legacyDmgStart = pickCardPopupStartPoint(dmgPop, w, h, createSeededRng(404));
      const disabledQueued = syncCardPopupQueue(
        createCardPopupQueueState(),
        [dmgPop],
        1000,
        { ...resolveCardPopupConfig({ cardPopupLanesEnabled: false, cardPopupFlightDir: dir }), maxHp: 1000 },
        { width: w, height: h },
        createSeededRng(404)
      );
      expect(disabledQueued.active[0]?.startPoint).toEqual(legacyDmgStart);
    }

    expect(sanitizeCardPopupFlightDir('sideways')).toBe('out');
    expect(resolveCardPopupConfig({ cardPopupFlightDir: 'unknown' }).flightDir).toBe('out');
    expect(resolveCardPopupConfig(null).flightDir).toBe('out');
  });

  it('9) POPUP-LANE-3 out on left lane (720px card, 330px box) lands in outer half with travel >= 25% half-width', () => {
    const w = 720;
    const h = 84;
    const box = { width: 330, height: 24 };
    const rect = CARD_POPUP_ZONES.z2;
    const allowedMinX = Math.max(CARD_POPUP_INSET_PX + box.width / 2, rect.xMin * w);
    const allowedMaxX = Math.min(w - CARD_POPUP_INSET_PX - box.width / 2, rect.xMax * w);
    const outerHalfMaxX = (allowedMinX + allowedMaxX) / 2;

    for (let s = 1; s <= 8; s++) {
      const startPt = pickCardPopupStartPoint(
        { tone: 'buff', text: 'ATK +28%' },
        w,
        h,
        createSeededRng(s),
        CARD_POPUP_INSET_PX,
        'z2',
        'out'
      );
      const endPt = pickCardPopupEndPoint(
        {},
        w,
        h,
        [],
        box,
        createSeededRng(s + 50),
        rect,
        'out',
        startPt
      );
      expect(endPt.x).toBeGreaterThanOrEqual(allowedMinX - 0.01);
      expect(endPt.x).toBeLessThanOrEqual(outerHalfMaxX + 0.01);
      expect(Math.abs(endPt.x - startPt.x)).toBeGreaterThanOrEqual(0.25 * (w / 2) - 0.01);
    }
  });

  it('10) POPUP-LANE-3 in direction keeps end point unchanged from legacy lane behavior', () => {
    const w = 720;
    const h = 84;
    const box = { width: 120, height: 20 };
    const rect = CARD_POPUP_ZONES.z2;
    const startPt = pickCardPopupStartPoint(
      { tone: 'buff', text: 'ATK +20%' },
      w,
      h,
      createSeededRng(99),
      CARD_POPUP_INSET_PX,
      'z2',
      'in'
    );
    const legacyEnd = pickCardPopupEndPoint({}, w, h, [], box, createSeededRng(123), rect);
    const inEnd = pickCardPopupEndPoint(
      {},
      w,
      h,
      [],
      box,
      createSeededRng(123),
      rect,
      'in',
      startPt
    );
    expect(inEnd).toEqual(legacyEnd);
  });

  it('11) POPUP-LANE-3 capCardPopupFontToBox shrinks wide "ATK +28%" to <= 45% card width and never below 9px', () => {
    const pop = { tone: 'buff' as const, text: 'ATK +28%' };
    const capped240 = capCardPopupFontToBox(pop, 'vi', 26, 240, 110);
    expect(capped240).toBeLessThan(26);
    expect(capped240).toBeGreaterThanOrEqual(9);
    const cappedBox = estimatePopupBoxSize(pop, 'vi', {
      startScalePct: 110,
      endScalePct: 110,
      fontPx: capped240,
    });
    expect(cappedBox.width).toBeLessThanOrEqual(240 * 0.45);

    const cappedNarrow = capCardPopupFontToBox(pop, 'vi', 26, 100, 110);
    expect(cappedNarrow).toBe(9);
  });

  it('12) POPUP-LANE-3 default end scale is 110 and start scale stays 100', () => {
    expect(DEFAULT_CARD_POPUP_END_SCALE_PCT).toBe(110);
    const defaults = resolveCardPopupConfig(null);
    expect(defaults.startScalePct).toBe(100);
    expect(defaults.endScalePct).toBe(110);
  });
});

