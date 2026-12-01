// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { getWorldSpeedPreset } from '../../data/worldSpeedPresets';
import { useGameStore } from '../../store/useGameStore';
import type { WorldClockState, WorldTimeConfig } from '../../types/game';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  DEFAULT_WORLD_TIME_CONFIG,
  migrateSaveData,
} from '../migration';
import { tickWorld } from '../worldClock';

const T0 = 1_700_000_000_000;

describe('H1a-1 — Live world clock & month ticks', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGameStore.getState().resetCampaign();
  });

  it('1) tickWorld adds elapsed/secondsPerDay days (monthSeconds 300, 2 days/month) and respects maxCatchUpDays', () => {
    const worldTime: WorldTimeConfig = {
      monthSeconds: 300,
      daysPerMonth: 2,
      maxCatchUpDays: 5,
      maxMonthsPerTick: 3,
      pauseInBattle: false,
      tickSeconds: 5,
      calendarV2: true,
    };
    const startClock: WorldClockState = {
      worldDay: 0,
      lastTickAt: T0,
      speedMode: 'normal',
      secondsPerDay: 180,
      paused: false,
      nextMonthAtDay: 2,
      lastSimDay: null,
    };

    // 75s / 150s per day = +0.5 worldDay
    const step1 = tickWorld(startClock, worldTime, T0 + 75_000, false);
    expect(step1.clock.speedMode).toBe('custom');
    expect(step1.clock.secondsPerDay).toBe(150);
    expect(step1.clock.worldDay).toBeCloseTo(0.5, 6);
    expect(step1.monthsDue).toBe(0);
    expect(step1.daysCrossed).toBe(0);

    // 2000s -> 13.33 raw days, clamped to maxCatchUpDays = 5
    const step2 = tickWorld(step1.clock, worldTime, T0 + 2_075_000, false);
    expect(step2.clock.worldDay).toBeCloseTo(5.5, 6);
    expect(step2.daysCrossed).toBe(5);

    // Paused clock moves nothing
    const pausedRes = tickWorld(
      { ...step2.clock, paused: true },
      worldTime,
      T0 + 3_075_000,
      false
    );
    expect(pausedRes.clock.worldDay).toBeCloseTo(5.5, 6);
    expect(pausedRes.monthsDue).toBe(0);
    expect(pausedRes.daysCrossed).toBe(0);
  });

  it('2) crosses month boundaries, caps at maxMonthsPerTick, and skips extra boundaries with no backlog', () => {
    const worldTime: WorldTimeConfig = {
      monthSeconds: 300,
      daysPerMonth: 2,
      maxCatchUpDays: 30,
      maxMonthsPerTick: 3,
      pauseInBattle: false,
      tickSeconds: 5,
      calendarV2: true,
    };
    const initial: WorldClockState = {
      worldDay: 0,
      lastTickAt: T0,
      speedMode: 'normal',
      secondsPerDay: 180,
      paused: false,
      nextMonthAtDay: null,
      lastSimDay: null,
    };

    // Null nextMonthAtDay initializes to worldDay + daysPerMonth with monthsDue = 0
    const initTick = tickWorld(initial, worldTime, T0, false);
    expect(initTick.clock.nextMonthAtDay).toBe(2);
    expect(initTick.monthsDue).toBe(0);

    // +1500s => +10 world days -> crosses days 2, 4, 6, 8, 10 (5 boundaries), capped at 3
    const bigTick = tickWorld(initTick.clock, worldTime, T0 + 1_500_000, false);
    expect(bigTick.clock.worldDay).toBeCloseTo(10, 6);
    expect(bigTick.monthsDue).toBe(3);
    expect(bigTick.clock.nextMonthAtDay).toBe(12);
    expect(bigTick.clock.nextMonthAtDay).toBeGreaterThan(bigTick.clock.worldDay);
    expect(bigTick.daysCrossed).toBe(10);

    // Next small tick has no leftover backlog
    const followUp = tickWorld(bigTick.clock, worldTime, T0 + 1_505_000, false);
    expect(followUp.monthsDue).toBe(0);
  });

  it('3) pauseInBattle adds no days while advancing lastTickAt', () => {
    const worldTime: WorldTimeConfig = {
      monthSeconds: 300,
      daysPerMonth: 2,
      maxCatchUpDays: 30,
      maxMonthsPerTick: 3,
      pauseInBattle: true,
      tickSeconds: 5,
    };
    const clock: WorldClockState = {
      worldDay: 1.25,
      lastTickAt: T0,
      speedMode: 'custom',
      secondsPerDay: 150,
      paused: false,
      nextMonthAtDay: 2,
      lastSimDay: null,
    };

    const res = tickWorld(clock, worldTime, T0 + 600_000, true);
    expect(res.clock.worldDay).toBeCloseTo(1.25, 6);
    expect(res.clock.lastTickAt).toBe(T0 + 600_000);
    expect(res.monthsDue).toBe(0);
    expect(res.daysCrossed).toBe(0);
  });

  it('4) finalize of a won battle leaves campaignMonth unchanged', () => {
    const store = useGameStore.getState();
    store.startCampaign('ClockPilot', 'striker');
    store.adminUpdateConfig({ alwaysWin: true });

    const monthBefore = useGameStore.getState().pilot.campaignMonth;
    const sectorId = useGameStore.getState().selectedSectorId;
    useGameStore.getState().startBattle(sectorId);

    const after = useGameStore.getState();
    expect(after.battle?.summary?.outcome).toBe('victory');
    expect(after.pilot.campaignMonth).toBe(monthBefore);
  });

  it('5) getWorldSpeedPreset maps presets + null and old saves without worldTime/nextMonthAtDay load with defaults', () => {
    expect(getWorldSpeedPreset(15)?.nameVi).toBe('Siêu nhanh');
    expect(getWorldSpeedPreset(200)).toBeNull();
    expect(CURRENT_SAVE_VERSION).toBe(16);

    const fresh = createFreshCampaignState('LegacyPilot', 'striker');
    const rawOld = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete (rawOld.adminConfig as Record<string, unknown>).worldTime;
    const rawClock = (rawOld.pilot as Record<string, unknown>)
      .worldClock as Record<string, unknown>;
    delete rawClock.nextMonthAtDay;
    delete rawClock.lastSimDay;

    const migrated = migrateSaveData(rawOld, 15);
    expect(migrated.adminConfig.worldTime).toEqual(DEFAULT_WORLD_TIME_CONFIG);
    expect(migrated.pilot.worldClock.nextMonthAtDay).toBeNull();
    expect(migrated.pilot.worldClock.lastSimDay).toBeNull();

    // Changing monthSeconds via setWorldMonthSeconds never jumps worldDay
    useGameStore.getState().startCampaign('SpeedPilot', 'striker');
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        worldClock: {
          worldDay: 1.5,
          lastTickAt: T0,
          speedMode: 'custom',
          secondsPerDay: 150,
          paused: false,
          nextMonthAtDay: 2,
          lastSimDay: null,
        },
      },
    }));
    useGameStore.getState().setWorldMonthSeconds(60, T0);
    const updated = useGameStore.getState();
    expect(updated.adminConfig.worldTime?.monthSeconds).toBe(60);
    expect(updated.pilot.worldClock.worldDay).toBeCloseTo(1.5, 6);
    expect(updated.pilot.worldClock.nextMonthAtDay).toBe(2);
    expect(updated.pilot.worldClock.secondsPerDay).toBe(2);
  });
});
