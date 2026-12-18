import { beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeConfig, BaseLifeState, BaseRuntimeState, PilotAccount } from '../../types/game';
import {
  canBuild,
  getEffectiveBaseTier,
  getStaffUsage,
} from '../baseBuildingsEngine';
import { runLifeUpdate } from '../baseLife';
import { cloneBaseLifeConfig } from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { useGameStore } from '../../store/useGameStore';

function makeLifeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig();
  if (overrides) {
    cfg.switches = { ...cfg.switches, ...overrides };
  }
  return cfg;
}

function makeLife(overrides?: Partial<BaseLifeState>): BaseLifeState {
  return {
    tier: 1,
    pop: 2000,
    supply: 80,
    score: 20,
    traits: [],
    fund: 50000,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setAlliedSectorLife(
  pilot: PilotAccount,
  sectorId: string,
  life: BaseLifeState
): PilotAccount {
  const existing: BaseRuntimeState = pilot.baseStates[sectorId] ?? {
    faction: 'allied',
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
  };
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...existing,
        faction: 'allied',
        status: 'operational',
        life,
      },
    },
  };
}

describe('LIFE-6: buildings engine (canBuild, start/cancel, discount, completion, effectiveTier, staff)', () => {
  beforeEach(() => {
    useGameStore.getState().startCampaign('LIFE-6 Tester', 'striker');
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cloneBaseLifeConfig(),
      },
    });
  });

  it('1. slot, tier, one-at-a-time and payer rules (+ 50% cancel refund to same payer)', () => {
    const cfgOff = makeLifeCfg({ buildings: false });
    const life = makeLife({
      tier: 1, // 2 slots
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    });
    expect(canBuild(life, 'ben_tau', cfgOff, 0).reason).toBe('switch_off');

    const cfg = makeLifeCfg({ life: true, buildings: true });
    // minTier rule using custom catalog entry
    const cfgWithHighMinTier = cloneBaseLifeConfig(cfg);
    cfgWithHighMinTier.buildings.catalog[1].minTier = 3;
    expect(
      canBuild(life, 'ben_tau', cfgWithHighMinTier, 0, { baseType: 'outpost' })
        .reason
    ).toBe('tier_too_low');

    // Capital cannot build mo_rong
    const capLife = makeLife({ tier: 5, buildings: [] });
    expect(
      canBuild(capLife, 'mo_rong', cfg, 0, { baseType: 'capital' }).reason
    ).toBe('not_for_capital');

    // Free slot vs full slots (Tier 1 = 2 slots): upgrading existing does NOT need a free slot, new building DOES
    const fullSlotLife = makeLife({
      tier: 1,
      buildings: [
        { id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true },
        { id: 'ben_tau', level: 1, doneDay: null },
      ],
    });
    expect(canBuild(fullSlotLife, 'kho_tiep_te', cfg, 0).reason).toBe('no_slot');
    expect(canBuild(fullSlotLife, 'ben_tau', cfg, 0).ok).toBe(true);

    // Payer checks & store startBuild / cancelBuild (50% refund to commander)
    const sector = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const pilotLow = setAlliedSectorLife(
      { ...useGameStore.getState().pilot, credits: 1000 },
      sector.id,
      makeLife({
        tier: 1,
        fund: 500, // ben_tau level 1 costs 3000
        buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
      })
    );
    useGameStore.setState({
      pilot: pilotLow,
      adminConfig: { ...useGameStore.getState().adminConfig, baseLife: cfg },
    });

    expect(
      useGameStore.getState().startBuild(sector.id, 'ben_tau', 'base').reason
    ).toBe('not_enough_money');
    expect(
      useGameStore.getState().startBuild(sector.id, 'ben_tau', 'commander').reason
    ).toBe('not_enough_money');

    useGameStore.setState({
      pilot: { ...useGameStore.getState().pilot, credits: 5000 },
    });
    const started = useGameStore
      .getState()
      .startBuild(sector.id, 'ben_tau', 'commander');
    expect(started).toEqual({
      ok: true,
      cost: 3000,
      days: 15,
      payer: 'commander',
    });
    expect(useGameStore.getState().pilot.credits).toBe(2000);

    // Only ONE build at a time per base
    expect(
      useGameStore.getState().startBuild(sector.id, 'khu_dan_cu', 'commander')
        .reason
    ).toBe('build_in_progress');

    // Cancel refunds 50% (1500) to commander and removes level-0 in-progress slot
    const canceled = useGameStore.getState().cancelBuild(sector.id, 'ben_tau');
    expect(canceled).toEqual({ ok: true, refund: 1500, payer: 'commander' });
    expect(useGameStore.getState().pilot.credits).toBe(3500);
    expect(
      useGameStore
        .getState()
        .pilot.baseStates[sector.id].life?.buildings.some((b) => b.id === 'ben_tau')
    ).toBe(false);
  });

  it('2. first 2 new builds take 15 days and the 3rd takes 30 days (prebuilt not counted)', () => {
    const cfg = makeLifeCfg({ life: true, buildings: true });
    cfg.buildings.baseBuildDays = 30;
    cfg.buildings.discountFirstN = 2;
    cfg.buildings.discountPct = 50;

    const sector = getMapNodes().find((n) => n.baseType === 'colony') ?? getMapNodes()[1];
    const startPilot = setAlliedSectorLife(
      useGameStore.getState().pilot,
      sector.id,
      makeLife({
        tier: 2, // 3 slots
        fund: 50000,
        buildings: [
          { id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true },
          { id: 'ben_tau', level: 1, doneDay: null, prebuilt: true },
        ],
      })
    );
    useGameStore.setState({
      pilot: startPilot,
      adminConfig: { ...useGameStore.getState().adminConfig, baseLife: cfg },
    });

    // Build 1 (buildsStarted = 0 -> 15 days)
    const b1 = useGameStore.getState().startBuild(sector.id, 'kho_tiep_te', 'base');
    expect(b1.ok).toBe(true);
    expect(b1.days).toBe(15);

    // Complete build 1 at day 15
    const after1 = runLifeUpdate(useGameStore.getState().pilot, cfg, 15).pilot;
    useGameStore.setState({ pilot: after1 });
    expect(after1.baseStates[sector.id].life?.buildsStarted).toBe(1);

    // Build 2 (buildsStarted = 1 -> 15 days)
    const b2 = useGameStore.getState().startBuild(sector.id, 'kho_tiep_te', 'base');
    expect(b2.ok).toBe(true);
    expect(b2.days).toBe(15);

    const after2 = runLifeUpdate(useGameStore.getState().pilot, cfg, 30).pilot;
    useGameStore.setState({ pilot: after2 });
    expect(after2.baseStates[sector.id].life?.buildsStarted).toBe(2);

    // Build 3 (buildsStarted = 2 -> 30 days)
    const b3 = useGameStore.getState().startBuild(sector.id, 'ben_tau', 'base');
    expect(b3.ok).toBe(true);
    expect(b3.days).toBe(30);
  });

  it('3. completion raises level + emits building news, and Mở rộng căn cứ raises effectiveTier (max 4, capital unchanged)', () => {
    const cfg = makeLifeCfg({ life: true, buildings: true });
    const sector = getMapNodes().find((n) => n.baseType === 'colony') ?? getMapNodes()[1];
    const startPilot = setAlliedSectorLife(
      useGameStore.getState().pilot,
      sector.id,
      makeLife({
        tier: 2,
        pop: 2000,
        fund: 50000,
        buildings: [
          { id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true },
          { id: 'ben_tau', level: 1, doneDay: null, prebuilt: true },
        ],
        lastUpdateDay: 0,
      })
    );
    useGameStore.setState({
      pilot: startPilot,
      adminConfig: { ...useGameStore.getState().adminConfig, baseLife: cfg },
    });

    // Upgrade ben_tau 1 -> 2 and build mo_rong 0 -> 1 -> 2 -> 3 (tier 2 + 3 capped at 4)
    const upBen = useGameStore.getState().startBuild(sector.id, 'ben_tau', 'base');
    expect(upBen.ok).toBe(true);
    // In-progress entry keeps current level = 1 until doneDay
    const inProgEntry = useGameStore
      .getState()
      .pilot.baseStates[sector.id].life?.buildings.find((b) => b.id === 'ben_tau');
    expect(inProgEntry?.level).toBe(1);
    expect(inProgEntry?.doneDay).toBe(15);

    const resDay15 = runLifeUpdate(useGameStore.getState().pilot, cfg, 15);
    const doneBen = resDay15.pilot.baseStates[sector.id].life?.buildings.find(
      (b) => b.id === 'ben_tau'
    );
    expect(doneBen?.level).toBe(2);
    expect(doneBen?.doneDay).toBeNull();
    expect(
      resDay15.news.some(
        (n) =>
          n.kind === 'building' &&
          n.sectorId === sector.id &&
          n.params?.buildingId === 'ben_tau' &&
          n.params?.level === 2
      )
    ).toBe(true);

    // Check effectiveTier with mo_rong levels 1..3 (start tier 2 -> 3, 4, 4) and capital remains 5
    const lifeTier2 = resDay15.pilot.baseStates[sector.id].life!;
    expect(getEffectiveBaseTier(lifeTier2, cfg, 'colony')).toBe(2);
    const withExp1: BaseLifeState = {
      ...lifeTier2,
      buildings: [...lifeTier2.buildings, { id: 'mo_rong', level: 1, doneDay: null }],
    };
    expect(getEffectiveBaseTier(withExp1, cfg, 'colony')).toBe(3);
    const withExp3: BaseLifeState = {
      ...lifeTier2,
      buildings: [...lifeTier2.buildings, { id: 'mo_rong', level: 3, doneDay: null }],
    };
    expect(getEffectiveBaseTier(withExp3, cfg, 'colony')).toBe(4);
    expect(getBaseModifiers(withExp3, cfg).effectiveTier).toBe(4);

    // Capital stays at tier 5 even if mo_rong present in raw data
    const capLife = makeLife({
      tier: 5,
      pop: 5000,
      buildings: [{ id: 'mo_rong', level: 2, doneDay: null }],
    });
    expect(getEffectiveBaseTier(capLife, cfg, 'capital')).toBe(5);
  });

  it('4. getStaffUsage computes needed vs available (pop - garrison crew), and half staff gives half effect', () => {
    const cfg = makeLifeCfg({ life: true, buildings: true });
    // khu_dan_cu level 1 needs 200 staff (+20% popCapPct)
    // garrison 4 GEAR * 50 crewPerGear = 200 crew used; pop = 300 -> available = 100 (half staff!)
    const halfStaffLife = makeLife({
      tier: 1,
      pop: 300,
      garrison: { ready: 4, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    });

    const staff = getStaffUsage(halfStaffLife, cfg, 'outpost');
    expect(staff.needed).toBe(200);
    expect(staff.crewUsed).toBe(200);
    expect(staff.available).toBe(100);
    expect(staff.share).toBe(0.5);

    const mods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: halfStaffLife.tier,
        traits: halfStaffLife.traits,
        buildings: halfStaffLife.buildings,
        pop: halfStaffLife.pop,
        staffAvailable: staff.available,
      },
      cfg
    );
    // Half of +20% popCapPct = +10% (total 110%)
    expect(mods.popCapMultPct).toBe(110);

    // Also passing BaseLifeState directly (with garrison) subtracts garrison crew automatically
    const directMods = getBaseModifiers(
      { ...halfStaffLife, baseType: 'outpost' },
      cfg
    );
    expect(directMods.popCapMultPct).toBe(110);
  });
});
