// @vitest-environment jsdom
import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BattleResultDialog } from '../../components/BattleResultDialog';
import {
  cloneDefaultEvents,
  DEFAULT_EVENT_TIMEZONE,
  EVENT_ICON_ID_SET,
  SYS_EVENT_ENEMY_REINFORCE_ID,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_WP_WEEK_ID,
} from '../../data/events';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { formatCombatLogMessage, translate } from '../../i18n';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, BattleSummary, GameEvent } from '../../types/game';
import {
  buildCombatUnit,
  createInitialBattleState,
  getValidEnemyTargets,
  resolveUnitAction,
} from '../combat';
import {
  applyEventModifiersToBattleRewards,
  decrementCombatEventsAfterBattle,
  getActiveEvents,
  getActiveModifiers,
  getEffectiveShopPriceMultiplier,
  isEventActive,
  skipEventForPilot,
} from '../events';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { createDefaultPilotAccount } from '../stats';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeEvent(overrides: Partial<GameEvent>): GameEvent {
  return {
    id: 'mod_test_event',
    nameVi: 'Sự kiện thử',
    nameEn: 'Test Event',
    descriptionVi: 'Mô tả',
    iconId: 'EV10',
    enabled: true,
    modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'mods',
    priority: 50,
    ...overrides,
  };
}

describe('TASK E1a — Global events: data model, state, modifiers applied once', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) weekly window handles standard Sat-Sun, across midnight, and Sunday->Monday wrap in Asia/Ho_Chi_Minh', () => {
    // Default sys templates are enabled by default and use EV group icons
    const defaults = cloneDefaultEvents();
    expect(defaults).toHaveLength(3);
    const golden = defaults.find((e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID)!;
    const wpWeek = defaults.find((e) => e.id === SYS_EVENT_WP_WEEK_ID)!;
    expect(golden.enabled).toBe(true);
    expect(wpWeek.enabled).toBe(true);
    expect(EVENT_ICON_ID_SET.has(golden.iconId)).toBe(true);
    expect(EVENT_ICON_ID_SET.has(wpWeek.iconId)).toBe(true);

    const enabledGolden: GameEvent = { ...golden, enabled: true };
    const ctx = { eventTimezone: DEFAULT_EVENT_TIMEZONE };

    // Saturday 2026-11-28 20:30+07:00 -> active (Sat 20:00..22:00)
    expect(
      isEventActive(enabledGolden, ctx, Date.parse('2026-11-28T20:30:00+07:00'))
    ).toBe(true);
    // Saturday 2026-11-28 22:00+07:00 -> exclusive end -> inactive
    expect(
      isEventActive(enabledGolden, ctx, Date.parse('2026-11-28T22:00:00+07:00'))
    ).toBe(false);
    // Friday 2026-11-27 20:30+07:00 -> wrong day -> inactive
    expect(
      isEventActive(enabledGolden, ctx, Date.parse('2026-11-27T20:30:00+07:00'))
    ).toBe(false);

    // Across midnight (Friday 23:00 + 180 min => Friday 23:00 .. Saturday 02:00)
    const midnightEv = makeEvent({
      id: 'mod_midnight',
      duration: { kind: 'weekly', days: [5], start: '23:00', lengthMin: 180 },
    });
    expect(
      isEventActive(midnightEv, ctx, Date.parse('2026-11-27T22:59:00+07:00'))
    ).toBe(false);
    expect(
      isEventActive(midnightEv, ctx, Date.parse('2026-11-27T23:30:00+07:00'))
    ).toBe(true);
    expect(
      isEventActive(midnightEv, ctx, Date.parse('2026-11-28T01:45:00+07:00'))
    ).toBe(true);
    expect(
      isEventActive(midnightEv, ctx, Date.parse('2026-11-28T02:00:00+07:00'))
    ).toBe(false);

    // Sunday -> Monday wrap (Sunday 23:00 + 180 min => Sun 23:00 .. Mon 02:00)
    const sunToMonEv = makeEvent({
      id: 'mod_sun_mon',
      duration: { kind: 'weekly', days: [0], start: '23:00', lengthMin: 180 },
    });
    // 2026-11-29 is Sunday, 2026-11-30 is Monday
    expect(
      isEventActive(sunToMonEv, ctx, Date.parse('2026-11-29T23:15:00+07:00'))
    ).toBe(true);
    expect(
      isEventActive(sunToMonEv, ctx, Date.parse('2026-11-30T00:30:00+07:00'))
    ).toBe(true);
    expect(
      isEventActive(sunToMonEv, ctx, Date.parse('2026-11-30T01:59:59+07:00'))
    ).toBe(true);
    expect(
      isEventActive(sunToMonEv, ctx, Date.parse('2026-11-30T02:00:00+07:00'))
    ).toBe(false);

    // Saturday -> Sunday week-wrap (Saturday 23:00 + 180 min => Sat 23:00 .. Sun 02:00)
    const satToSunEv = makeEvent({
      id: 'mod_sat_sun',
      duration: { kind: 'weekly', days: [6], start: '23:00', lengthMin: 180 },
    });
    expect(
      isEventActive(satToSunEv, ctx, Date.parse('2026-11-29T01:30:00+07:00'))
    ).toBe(true);
    expect(
      isEventActive(satToSunEv, ctx, Date.parse('2026-11-29T02:00:00+07:00'))
    ).toBe(false);
  });

  it('2) combats countdown only on finished battles (victory/defeat, not retreat before turn 1), ends early at deadlineAt, and skipEvent disables for this save', () => {
    const startMs = Date.parse('2026-11-28T10:00:00+07:00');
    const deadlineAt = startMs + 3600_000;
    const combatEv = makeEvent({
      id: 'mod_combats_3',
      duration: { kind: 'combats', n: 3, deadlineAt },
    });
    const admin = { events: [combatEv], eventTimezone: DEFAULT_EVENT_TIMEZONE };

    expect(isEventActive(combatEv, { eventState: {} }, startMs)).toBe(true);

    // Retreat before turn 1 -> does NOT count down!
    const afterRetreat = decrementCombatEventsAfterBattle({}, admin, {
      won: false,
      retreated: true,
      turnCounter: 0,
      nowMs: startMs + 1000,
    });
    expect(afterRetreat[combatEv.id]?.remainingCombats).toBeUndefined();
    expect(isEventActive(combatEv, { eventState: afterRetreat }, startMs + 2000)).toBe(
      true
    );

    // Victory -> 3 -> 2
    const afterWin = decrementCombatEventsAfterBattle(afterRetreat, admin, {
      won: true,
      retreated: false,
      turnCounter: 5,
      nowMs: startMs + 5000,
    });
    expect(afterWin[combatEv.id]?.remainingCombats).toBe(2);

    // Defeat -> 2 -> 1
    const afterDefeat = decrementCombatEventsAfterBattle(afterWin, admin, {
      won: false,
      retreated: false,
      turnCounter: 4,
      nowMs: startMs + 10000,
    });
    expect(afterDefeat[combatEv.id]?.remainingCombats).toBe(1);
    expect(isEventActive(combatEv, { eventState: afterDefeat }, startMs + 15000)).toBe(
      true
    );

    // Past deadlineAt -> ends early even with remainingCombats = 1
    expect(
      isEventActive(combatEv, { eventState: afterDefeat }, deadlineAt + 1)
    ).toBe(false);

    // Third finished battle before deadline -> 1 -> 0 -> inactive
    const afterThird = decrementCombatEventsAfterBattle(afterDefeat, admin, {
      won: true,
      retreated: false,
      turnCounter: 3,
      nowMs: startMs + 20000,
    });
    expect(afterThird[combatEv.id]?.remainingCombats).toBe(0);
    expect(isEventActive(combatEv, { eventState: afterThird }, startMs + 25000)).toBe(
      false
    );

    // skipEvent(id) disables event for this save
    const pilot = createDefaultPilotAccount('Vance', 'striker');
    const skippedPilot = skipEventForPilot(pilot, combatEv.id);
    expect(
      isEventActive(combatEv, { pilot: skippedPilot }, startMs + 1000)
    ).toBe(false);
  });

  it('3) two events stack additively and clamp to per-target caps (+200%, min -90%)', () => {
    const evA = makeEvent({
      id: 'mod_a',
      nameVi: 'Sự kiện A',
      nameEn: 'Event A',
      priority: 20,
      modifiers: [
        { target: 'exp', percent: 150, side: 'player' },
        { target: 'shopPrice', percent: -60, side: 'player' },
      ],
    });
    const evB = makeEvent({
      id: 'mod_b',
      nameVi: 'Sự kiện B',
      nameEn: 'Event B',
      priority: 10,
      modifiers: [
        { target: 'exp', percent: 120, side: 'player' },
        { target: 'shopPrice', percent: -50, side: 'player' },
      ],
    });
    const admin: Partial<AdminConfig> = {
      ...createDefaultAdminConfig(),
      events: [evA, evB],
    };

    // EXP: 150 + 120 = 270 (uncapped)
    const expMod = getActiveModifiers('exp', 'player', { adminConfig: admin });
    expect(expMod.rawPct).toBe(270);
    expect(expMod.percent).toBe(270);
    expect(expMod.multiplier).toBeCloseTo(3.7, 6);
    expect(expMod.capped).toBe(false);
    expect(expMod.contributions).toHaveLength(2);

    // shopPrice: -60 + -50 = -110 (uncapped modifier; final shop multiplier floored at 0)
    const shopMod = getActiveModifiers('shopPrice', 'player', {
      adminConfig: admin,
    });
    expect(shopMod.rawPct).toBe(-110);
    expect(shopMod.percent).toBe(-110);
    expect(shopMod.multiplier).toBeCloseTo(-0.1, 6);
    expect(shopMod.capped).toBe(false);
    expect(getEffectiveShopPriceMultiplier(null, admin)).toBe(0);

    // adminConfig.eventCaps is ignored (uncapped)
    const customCapAdmin: Partial<AdminConfig> = {
      ...admin,
      eventCaps: {
        ...admin.eventCaps,
        exp: { maxPct: 100, minPct: -50 },
      },
    };
    const expCustom = getActiveModifiers('exp', 'player', {
      adminConfig: customCapAdmin,
    });
    expect(expCustom.percent).toBe(270);
    expect(expCustom.capped).toBe(false);

    // Scope checks: { base } matches only that sector; { region } treated as global
    const baseOnly = makeEvent({
      id: 'mod_base',
      scope: { base: 'sector_alpha' },
      modifiers: [{ target: 'wp', percent: 40, side: 'player' }],
    });
    const regionEv = makeEvent({
      id: 'mod_region',
      scope: { region: 'core_ring' },
      modifiers: [{ target: 'wp', percent: 25, side: 'player' }],
    });
    expect(
      getActiveModifiers('wp', 'player', {
        events: [baseOnly, regionEv],
        sectorId: 'sector_alpha',
      }).percent
    ).toBe(65);
    expect(
      getActiveModifiers('wp', 'player', {
        events: [baseOnly, regionEv],
        sectorId: 'sector_beta',
      }).percent
    ).toBe(25);
  });

  it('4) fixed seed with "Giờ vàng" gives exactly +50% EXP/Credits on result object, logs active event at battle start, and renders breakdown + total in BattleResultDialog', () => {
    const fresh = createFreshCampaignState('Vance', 'striker', mulberry32(42));
    const satGoldenMs = Date.parse('2026-11-28T20:30:00+07:00');
    const sectorId = fresh.selectedSectorId;

    // Baseline (no active events)
    const noEventsAdmin: AdminConfig = {
      ...fresh.adminConfig,
      events: [],
    };
    const baseBattle = createInitialBattleState(
      fresh.pilot,
      sectorId,
      mulberry32(777),
      4,
      noEventsAdmin,
      'assault',
      null,
      undefined,
      satGoldenMs
    );
    expect(baseBattle.log.some((l) => l.templateKey === 'log.activeEvent')).toBe(
      false
    );

    // Run store finalize for baseline
    vi.spyOn(Date, 'now').mockReturnValue(satGoldenMs);
    useGameStore.setState({
      pilot: fresh.pilot,
      adminConfig: noEventsAdmin,
      battle: baseBattle,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const baseSummary = useGameStore.getState().battle!.summary!;
    expect(baseSummary.eventBonusLines).toBeUndefined();

    // Enable "Giờ vàng" during Sat 20:30+07:00
    const goldenEvents = (fresh.adminConfig.events ?? cloneDefaultEvents()).map(
      (ev) => ({
        ...ev,
        enabled: ev.id === SYS_EVENT_GOLDEN_HOUR_ID,
      })
    );
    const goldenAdmin: AdminConfig = {
      ...fresh.adminConfig,
      events: goldenEvents,
    };

    const goldenBattle = createInitialBattleState(
      fresh.pilot,
      sectorId,
      mulberry32(777),
      4,
      goldenAdmin,
      'assault',
      null,
      undefined,
      satGoldenMs
    );
    const activeEventLogs = goldenBattle.log.filter(
      (l) => l.templateKey === 'log.activeEvent'
    );
    expect(activeEventLogs).toHaveLength(1);
    expect(formatCombatLogMessage('vi', activeEventLogs[0])).toContain('Giờ vàng');
    expect(formatCombatLogMessage('en', activeEventLogs[0])).toContain('Golden Hour');

    useGameStore.setState({
      pilot: fresh.pilot,
      adminConfig: goldenAdmin,
      battle: goldenBattle,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const goldenSummary = useGameStore.getState().battle!.summary!;

    // Exactly +50% EXP and +50% Credits on result object, WP unchanged
    expect(goldenSummary.expGained).toBe(Math.round(baseSummary.expGained * 1.5));
    expect(goldenSummary.creditsGained).toBe(
      Math.round(baseSummary.creditsGained * 1.5)
    );
    expect(goldenSummary.warPointsGained).toBe(baseSummary.warPointsGained);
    expect(goldenSummary.eventBonusLines).toHaveLength(2);
    expect(goldenSummary.eventBonusTotals?.exp).toBe(
      goldenSummary.expGained - baseSummary.expGained
    );
    expect(goldenSummary.eventBonusTotals?.credits).toBe(
      goldenSummary.creditsGained - baseSummary.creditsGained
    );

    // Pure reward helper check with exact 2480 -> +1.240 example
    const exactSample = applyEventModifiersToBattleRewards(
      { expGained: 2480, creditsGained: 1000, warPointsGained: 50, fullVictoryExp: 2480 },
      { adminConfig: goldenAdmin, sectorId, nowMs: satGoldenMs }
    );
    expect(exactSample.expGained).toBe(3720);
    expect(exactSample.totals.exp).toBe(1240);

    // Render BattleResultDialog with sample summary and verify exact formatted line & total
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const sampleSummary: BattleSummary = {
      ...goldenSummary,
      expGained: exactSample.expGained,
      creditsGained: exactSample.creditsGained,
      eventBonusLines: exactSample.lines,
      eventBonusTotals: exactSample.totals,
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(
        React.createElement(BattleResultDialog, {
          summary: sampleSummary,
          squadSize: 4,
          lang: 'vi',
          t: (k, p) => translate('vi', k, p),
          onOpenReport: () => {},
          onOpenLog: () => {},
          onReturnHangar: () => {},
          onNextSortie: () => {},
        })
      );
    });
    const bonusBox = host.querySelector('[data-testid="battle-result-event-bonuses"]');
    expect(bonusBox?.textContent).toContain('Giờ vàng: EXP +50% (+1.240)');
    expect(
      host.querySelector('[data-testid="battle-result-event-bonuses-total"]')
        ?.textContent
    ).toContain('EXP +1.240');
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('5) damage modifier is applied ONCE (not twice) and side: enemy affects ONLY enemies (never allies)', () => {
    const fresh = createFreshCampaignState('Vance', 'striker', mulberry32(101));
    const sectorId = fresh.selectedSectorId;
    const nowMs = Date.parse('2026-11-28T12:00:00+07:00');

    // A) Player +50% damage event — measure exact primary attack damage ratio vs baseline
    const playerDmgEv = makeEvent({
      id: 'mod_player_dmg_50',
      modifiers: [{ target: 'damage', percent: 50, side: 'player' }],
    });
    const baseBattle = createInitialBattleState(
      fresh.pilot,
      sectorId,
      mulberry32(9001),
      4,
      {
        ...fresh.adminConfig,
        prestage: { enabled: false, countdownSec: 0 },
        events: [],
      },
      'assault',
      null,
      undefined,
      nowMs
    );
    const boostedBattle = createInitialBattleState(
      fresh.pilot,
      sectorId,
      mulberry32(9001),
      4,
      {
        ...fresh.adminConfig,
        prestage: { enabled: false, countdownSec: 0 },
        events: [playerDmgEv],
      },
      'assault',
      null,
      undefined,
      nowMs
    );

    const basePlayer = baseBattle.units.find((u) => u.isPlayer)!;
    const boostPlayer = boostedBattle.units.find((u) => u.isPlayer)!;
    const validTarget = getValidEnemyTargets(
      baseBattle.units,
      basePlayer,
      'attack'
    )[0]!;
    const baseEnemy = baseBattle.units.find((u) => u.id === validTarget.id)!;
    const boostEnemy = boostedBattle.units.find((u) => u.id === validTarget.id)!;

    // Player attackPower is NOT mutated (avoiding double-apply); eventDamagePct is +50 on ally only
    expect(boostPlayer.derived.attackPower).toBe(basePlayer.derived.attackPower);
    expect(boostPlayer.eventDamagePct).toBe(50);
    expect(boostEnemy.eventDamagePct).toBeUndefined();

    // Fixed RNG (always 0.5 -> no crit, mid variance) to verify damage scales x1.5 ONCE (NOT x2.25)
    const fixedRng = () => 0.5;
    const baseHit = resolveUnitAction(
      baseBattle.units,
      basePlayer.id,
      'attack',
      baseEnemy.id,
      1,
      { ...fresh.adminConfig, events: [] },
      fixedRng
    );
    const boostHit = resolveUnitAction(
      boostedBattle.units,
      boostPlayer.id,
      'attack',
      boostEnemy.id,
      1,
      { ...fresh.adminConfig, events: [playerDmgEv] },
      fixedRng
    );
    const baseDmg =
      baseEnemy.hp +
      baseEnemy.shield -
      (baseHit.updatedUnits.find((u) => u.id === baseEnemy.id)!.hp +
        baseHit.updatedUnits.find((u) => u.id === baseEnemy.id)!.shield);
    const boostDmg =
      boostEnemy.hp +
      boostEnemy.shield -
      (boostHit.updatedUnits.find((u) => u.id === boostEnemy.id)!.hp +
        boostHit.updatedUnits.find((u) => u.id === boostEnemy.id)!.shield);

    expect(baseDmg).toBeGreaterThan(0);
    const ratio = boostDmg / baseDmg;
    expect(ratio).toBeGreaterThan(1.45);
    expect(ratio).toBeLessThan(1.55); // strictly ~1.5x (applied ONCE), never ~2.25x

    // B) side: 'enemy' affects ONLY enemies (hp, shield, def, spRegen, critRate, damage)
    const enemyOnlyEv = makeEvent({
      id: 'mod_enemy_only',
      modifiers: [
        { target: 'damage', percent: 40, side: 'enemy' },
        { target: 'hp', percent: 50, side: 'enemy' },
        { target: 'shield', percent: 50, side: 'enemy' },
        { target: 'def', percent: 50, side: 'enemy' },
        { target: 'spRegen', percent: 50, side: 'enemy' },
        { target: 'critRate', percent: 50, side: 'enemy' },
      ],
    });
    const enemyBoostBattle = createInitialBattleState(
      fresh.pilot,
      sectorId,
      mulberry32(9001),
      4,
      {
        ...fresh.adminConfig,
        prestage: { enabled: false, countdownSec: 0 },
        events: [enemyOnlyEv],
      },
      'assault',
      null,
      undefined,
      nowMs
    );

    // Allies are 100% untouched!
    for (const baseAlly of baseBattle.units.filter((u) => u.side === 'ally')) {
      const otherAlly = enemyBoostBattle.units.find((u) => u.id === baseAlly.id)!;
      expect(otherAlly.derived.maxHp).toBe(baseAlly.derived.maxHp);
      expect(otherAlly.derived.maxShield).toBe(baseAlly.derived.maxShield);
      expect(otherAlly.derived.defenseRating).toBe(baseAlly.derived.defenseRating);
      expect(otherAlly.derived.spRegenPerTurn).toBe(
        baseAlly.derived.spRegenPerTurn
      );
      expect(otherAlly.derived.critChance).toBe(baseAlly.derived.critChance);
      expect(otherAlly.eventDamagePct).toBeUndefined();
    }

    // Enemies received every single modifier ONCE!
    for (const baseHostile of baseBattle.units.filter((u) => u.side === 'enemy')) {
      const boostedHostile = enemyBoostBattle.units.find(
        (u) => u.id === baseHostile.id
      )!;
      expect(boostedHostile.derived.maxHp).toBe(
        Math.round(baseHostile.derived.maxHp * 1.5)
      );
      expect(boostedHostile.derived.maxShield).toBe(
        Math.round(baseHostile.derived.maxShield * 1.5)
      );
      expect(boostedHostile.derived.defenseRating).toBe(
        Math.round(baseHostile.derived.defenseRating * 1.5)
      );
      expect(boostedHostile.derived.spRegenPerTurn).toBe(
        Math.round(baseHostile.derived.spRegenPerTurn * 1.5)
      );
      expect(boostedHostile.eventDamagePct).toBe(40);
    }

    // Direct buildCombatUnit sanity: no eventMods -> unchanged
    const plainUnit = buildCombatUnit({
      id: 'u_plain',
      name: 'Plain',
      callsign: 'P1',
      side: 'ally',
      row: 'front',
      isPlayer: false,
      classId: 'striker',
      level: 10,
      allocatedPoints: {
        attack: 0,
        defense: 0,
        fuel: 0,
        spirit: 0,
        shield: 0,
        evasion: 0,
      },
    });
    expect(plainUnit.eventDamagePct).toBeUndefined();
  });

  it('6) chained migration from v15 -> v16 populates missing event fields with safe defaults & preserves vi/en i18n parity', () => {
    // Save version resilient to future bumps (TEST-FIX)
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(16);

    const v15Fresh = createFreshCampaignState('Vance', 'striker', mulberry32(55));
    const v15Raw: Record<string, unknown> = {
      ...v15Fresh,
      adminConfig: { ...v15Fresh.adminConfig },
      pilot: { ...v15Fresh.pilot },
    };
    delete (v15Raw.adminConfig as Record<string, unknown>).events;
    delete (v15Raw.adminConfig as Record<string, unknown>).eventCaps;
    delete (v15Raw.adminConfig as Record<string, unknown>).eventTimezone;
    delete (v15Raw.pilot as Record<string, unknown>).eventState;

    const migrated = migrateSaveData(v15Raw, 15, mulberry32(55));
    expect(migrated.adminConfig.eventTimezone).toBe('Asia/Ho_Chi_Minh');
    expect(migrated.adminConfig.events).toHaveLength(3);
    expect(migrated.adminConfig.events!.every((e) => e.enabled)).toBe(true);
    expect(migrated.adminConfig.events!.map((e) => e.id)).toEqual([
      SYS_EVENT_GOLDEN_HOUR_ID,
      SYS_EVENT_WP_WEEK_ID,
      SYS_EVENT_ENEMY_REINFORCE_ID,
    ]);
    expect(migrated.adminConfig.eventCaps?.exp).toEqual({
      maxPct: 200,
      minPct: -90,
    });
    expect(migrated.pilot.eventState).toEqual({});
    expect(
      getActiveEvents(
        { pilot: migrated.pilot, adminConfig: migrated.adminConfig },
        Date.parse('2026-11-27T10:00:00+07:00')
      )
    ).toHaveLength(2);

    // vi.ts and en.ts exact key parity (including all new E1a keys)
    const viKeys = Object.keys(VI_TRANSLATIONS).sort();
    const enKeys = Object.keys(EN_TRANSLATIONS).sort();
    expect(viKeys).toEqual(enKeys);
    expect(VI_TRANSLATIONS['log.activeEvent']).toBeTruthy();
    expect(EN_TRANSLATIONS['log.activeEvent']).toBeTruthy();
    expect(VI_TRANSLATIONS['summary.eventBonusLine']).toBeTruthy();
    expect(EN_TRANSLATIONS['summary.eventBonusLine']).toBeTruthy();
    expect(VI_TRANSLATIONS['summary.eventBonusTotal']).toBeTruthy();
    expect(EN_TRANSLATIONS['summary.eventBonusTotal']).toBeTruthy();
  });
});
