import { describe, expect, it } from 'vitest';
import {
  cloneDefaultEvents,
  SYS_EVENT_GALACTIC_FEDERATION_ID,
} from '../../data/events';
import { DEFAULT_RAIDS_CONFIG, sanitizeRaidsConfig } from '../../data/raids';
import { getStatusEntry } from '../../data/statusEffects';
import type {
  AdminConfig,
  GameEvent,
  PilotAccount,
} from '../../types/game';
import { createInitialBattleState } from '../combatInit';
import { applyDamageToUnit } from '../combatTargeting';
import { sortTurnOrder } from '../combatTurnOrder';
import {
  getWorldMonthsPhase,
  reactivateEvent,
  sanitizeGameEvent,
} from '../events';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import {
  abandonRaidRun,
  buildRaidAllyRosterSpecs,
  buildRaidStageBattleState,
  getPilotRaidProgress,
  getRaidLobbyView,
  makeRaidSimLossKey,
  onStageLoss,
  onStageWin,
  spawnRaidStage2Wave2,
  startRaidRun,
} from '../raid';
import {
  applyRaidPostActionChecks,
  KEMETE_PHASE2_LINE,
  KEMETE_PHASE3_LINE,
  onRaidRoundStart,
  resolveKemeteRaidTurn,
} from '../raidKemete';
import {
  computeStageIfPointsPayout,
  DEFAULT_RAID_REWARDS_CONFIG,
  evalRaidRewardRow,
  getRaidBonusWinStatus,
  getRaidMkBonusMult,
  getRaidRewardPreview,
  rollRaidStage3Drops,
} from '../raidReward';
import { applyStatusWithMeta } from '../statusEngine';
import { useGameStore } from '../../store/useGameStore';

function makeTestPilot(level = 50): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const adminConfig = createDefaultAdminConfig();
  const fresh = createFreshCampaignState('Commander Test', 'striker');
  const pilot: PilotAccount = {
    ...fresh.pilot,
    gears: {
      ...fresh.pilot.gears,
      striker: {
        ...fresh.pilot.gears.striker,
        level,
      },
      siege: {
        ...fresh.pilot.gears.siege,
        level,
      },
    },
    activeGearId: 'striker',
  };
  return { pilot, adminConfig };
}

function mustStart(
  pilot: PilotAccount,
  mk: number,
  mode: 'de' | 'trung_binh' | 'kho' | 'dia_nguc',
  adminConfig: AdminConfig
): PilotAccount {
  const res = startRaidRun(pilot, mk, mode, adminConfig);
  if (!res.ok) {
    throw new Error(`Expected startRaidRun ok, got ${res.reason}`);
  }
  return res.pilot;
}

describe('TASK RAID-1-ENGINE — LAST HOPE Raid 1 KEMETE', () => {
  it('1) Event reactivation (ITEM 0): anchorWorldDay restarts worldMonths immediately (offset 0) or after n months (offset n), unanchored unchanged, and sys_galactic_federation migrates once', () => {
    const dpm = 30;
    const baseEvent: GameEvent = sanitizeGameEvent({
      id: 'ev_test_wm',
      nameVi: 'Test WM',
      nameEn: 'Test WM',
      layer: 'world',
      faction: 'allied',
      enabled: false,
      duration: {
        kind: 'worldMonths',
        activeMonths: 2,
        cooldownMonths: 4,
        offsetMonths: 0,
        repeat: true,
      },
      modifiers: [],
    })!;
    const baseDur = baseEvent.duration as Extract<
      GameEvent['duration'],
      { kind: 'worldMonths' }
    >;

    // Without anchor, month 3 (day 90) is inside cooldown [2..6)
    const noAnchorCooldown = getWorldMonthsPhase(baseDur, 90, dpm);
    expect(noAnchorCooldown.active).toBe(false);

    // Re-ticking at worldDay 90 with offset 0 -> starts active immediately
    const reactivatedNow = reactivateEvent(baseEvent, 90, dpm);
    expect(reactivatedNow.event.enabled).toBe(true);
    expect(reactivatedNow.event.anchorWorldDay).toBe(90);
    expect(
      getWorldMonthsPhase(
        reactivatedNow.event.duration as typeof baseDur,
        90,
        dpm,
        reactivatedNow.event.anchorWorldDay
      ).active
    ).toBe(true);

    // Re-ticking with offset n=2 months -> waits 2 months, active at day 90 + 60 = 150
    const offsetDur: typeof baseDur = {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 4,
      offsetMonths: 2,
      repeat: true,
    };
    const offsetEvent: GameEvent = {
      ...baseEvent,
      duration: offsetDur,
    };
    const reactivatedDelayed = reactivateEvent(offsetEvent, 90, dpm);
    expect(
      getWorldMonthsPhase(
        offsetDur,
        90,
        dpm,
        reactivatedDelayed.event.anchorWorldDay
      ).active
    ).toBe(false);
    expect(
      getWorldMonthsPhase(
        offsetDur,
        150,
        dpm,
        reactivatedDelayed.event.anchorWorldDay
      ).active
    ).toBe(true);

    // Default catalog includes sys_galactic_federation & migration adds it once
    const defaults = cloneDefaultEvents();
    expect(defaults.some((e) => e.id === SYS_EVENT_GALACTIC_FEDERATION_ID)).toBe(true);
    const { pilot, adminConfig } = makeTestPilot(20);
    const strippedConfig: AdminConfig = {
      ...adminConfig,
      galacticFederationEventV1: undefined,
      events: (adminConfig.events ?? []).filter(
        (e) => e.id !== SYS_EVENT_GALACTIC_FEDERATION_ID
      ),
    };
    const saveWithoutFlag = {
      saveVersion: CURRENT_SAVE_VERSION,
      pilot: {
        ...pilot,
        worldClock: {
          ...(pilot.worldClock ?? {
            worldDay: 0,
            lastRealMs: 0,
            paused: false,
            carryRealMs: 0,
          }),
          worldDay: 45,
        },
      },
      adminConfig: strippedConfig,
    };
    const migrated = migrateSaveData(saveWithoutFlag, CURRENT_SAVE_VERSION);
    const fedEv = migrated.adminConfig.events?.find(
      (e) => e.id === SYS_EVENT_GALACTIC_FEDERATION_ID
    );
    expect(fedEv).toBeDefined();
    expect(fedEv?.anchorWorldDay).toBe(45);
    expect(CURRENT_SAVE_VERSION).toBe(16);
  });

  it('2) Gates: startRaidRun refuses level < minLevel, mk > unlockedMk, existing active run, or disabled raids', () => {
    const { pilot: lowPilot, adminConfig } = makeTestPilot(8);
    const tooLow = startRaidRun(lowPilot, 1, 'de', adminConfig);
    expect(tooLow.ok).toBe(false);
    if (!tooLow.ok) expect(tooLow.reason).toBe('level_too_low');

    const { pilot } = makeTestPilot(50);
    const lockedMk = startRaidRun(pilot, 2, 'de', adminConfig);
    expect(lockedMk.ok).toBe(false);
    if (!lockedMk.ok) expect(lockedMk.reason).toBe('mk_locked');

    const disabled = startRaidRun(pilot, 1, 'de', {
      ...adminConfig,
      raids: { ...DEFAULT_RAIDS_CONFIG, enabled: false },
    });
    expect(disabled.ok).toBe(false);
    if (!disabled.ok) expect(disabled.reason).toBe('raid_disabled');

    const started = startRaidRun(pilot, 1, 'de', adminConfig);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.pilot.raids?.kemete?.run?.stage).toBe(1);
    const duplicate = startRaidRun(started.pilot, 1, 'de', adminConfig);
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.reason).toBe('run_in_progress');
  });

  it('3) Retries & MISSION FAILED: 3 losses end the run and keep simLosses; abandonRaidRun also fails the run', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const pStart = mustStart(pilot, 1, 'kho', adminConfig);

    const loss1 = onStageLoss(pStart, adminConfig);
    expect(loss1.missionFailed).toBe(false);
    expect(loss1.pilot.raids?.kemete?.run?.tryNo).toBe(2);

    const loss2 = onStageLoss(loss1.pilot, adminConfig);
    expect(loss2.missionFailed).toBe(false);
    expect(loss2.pilot.raids?.kemete?.run?.tryNo).toBe(3);

    const loss3 = onStageLoss(loss2.pilot, adminConfig);
    expect(loss3.missionFailed).toBe(true);
    expect(loss3.pilot.raids?.kemete?.run).toBeUndefined();
    const key = makeRaidSimLossKey(1, 'kho');
    expect(loss3.pilot.raids?.kemete?.simLosses[key]).toBe(3);

    // Abandon counts as mission failed and clears run
    const pStart2 = mustStart(loss3.pilot, 1, 'kho', adminConfig);
    const abandoned = abandonRaidRun(pStart2, adminConfig);
    expect(abandoned.missionFailed).toBe(true);
    expect(abandoned.pilot.raids?.kemete?.run).toBeUndefined();
  });

  it('4) Stage 1 Belt Cannon: telegraphs 1 round early, fires every beltEveryRounds, hits shield first, and NEVER kills (clamps at 1 HP)', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const pStart = mustStart(pilot, 1, 'dia_nguc', adminConfig);
    const battle = buildRaidStageBattleState({
      pilot: pStart,
      adminConfig,
      rng: () => 0.1,
    });
    expect(battle).not.toBeNull();
    // Round 1 announces Belt Cannon for round 2
    expect(battle!.raid?.telegraph?.source).toBe('belt');
    expect(battle!.raid?.telegraph?.round).toBe(2);
    const targetRow = battle!.raid!.telegraph!.row!;

    // Set every ally in targetRow to 1 HP and 0 Shield
    const fragileBattle = {
      ...battle!,
      units: battle!.units.map((u) =>
        u.side === 'ally' && u.row === targetRow
          ? { ...u, hp: 1, shield: 0 }
          : u
      ),
    };
    const res = onRaidRoundStart(fragileBattle, 2, adminConfig, () => 0.2);
    const survivorsInRow = res.units.filter(
      (u) => u.side === 'ally' && u.row === targetRow
    );
    expect(survivorsInRow.length).toBeGreaterThan(0);
    for (const ally of survivorsInRow) {
      expect(ally.alive).toBe(true);
      expect(ally.hp).toBe(1);
    }
  });

  it('5) NPC gear & allies: factor in 70-125% at 0 losses, +5 per loss, identical across stages of one run, Sim Data buff applied, non-raid NPCs get NO equipment bonuses', () => {
    const { pilot, adminConfig } = makeTestPilot(45);
    const cleanAdmin: AdminConfig = { ...adminConfig, events: [] };
    const pStart = mustStart(pilot, 1, 'trung_binh', cleanAdmin);
    const run = pStart.raids!.kemete!.run!;
    const rosterRes0 = buildRaidAllyRosterSpecs({
      pilot: pStart,
      mk: run.mk,
      mode: run.mode,
      runSeed: run.runSeed,
      simLosses: 0,
      adminConfig: cleanAdmin,
    });
    const npcSpecs0 = rosterRes0.roster.filter((r) => !r.isPlayer);
    expect(rosterRes0.roster.length).toBe(12); // 2 parties * 6
    expect(
      npcSpecs0.every((n) => n.effectiveGearPct >= 70 && n.effectiveGearPct <= 125)
    ).toBe(true);

    // Same run across stage 1 and stage 2 produces identical NPC gear factors
    const s1Battle = buildRaidStageBattleState({
      pilot: pStart,
      adminConfig: cleanAdmin,
      rng: () => 0.3,
    })!;
    const wonS1 = onStageWin(pStart, cleanAdmin);
    const s2Battle = buildRaidStageBattleState({
      pilot: wonS1.pilot,
      adminConfig: cleanAdmin,
      rng: () => 0.3,
    })!;
    const s1Factors = s1Battle.units
      .filter((u) => u.side === 'ally' && !u.isPlayer)
      .map((u) => u.raidNpcGearPct);
    const s2Factors = s2Battle.units
      .filter((u) => u.side === 'ally' && !u.isPlayer)
      .map((u) => u.raidNpcGearPct);
    expect(s1Factors).toEqual(s2Factors);

    // +1 loss shifts factor by +5% and grants "Dữ Liệu Mô Phỏng +5%" buff
    const lost = onStageLoss(pStart, cleanAdmin);
    const rosterRes1 = buildRaidAllyRosterSpecs({
      pilot: lost.pilot,
      mk: run.mk,
      mode: run.mode,
      runSeed: run.runSeed,
      simLosses: 1,
      adminConfig: cleanAdmin,
    });
    expect(
      rosterRes1.roster.filter((r) => !r.isPlayer).map((r) => r.effectiveGearPct)
    ).toEqual(npcSpecs0.map((r) => r.effectiveGearPct + 5));
    const lostBattle = buildRaidStageBattleState({
      pilot: lost.pilot,
      adminConfig: cleanAdmin,
      rng: () => 0.3,
    })!;
    const playerUnit = lostBattle.units.find((u) => u.isPlayer)!;
    expect(
      playerUnit.statuses.some((s) =>
        (s.sourceName ?? '').includes('Dữ Liệu Mô Phỏng +5%')
      )
    ).toBe(true);

    // Non-raid battle NPC allies have no raidNpcGearPct / raidParty
    const normalBattle = createInitialBattleState(
      pilot,
      pilot.unlockedSectorIds[0],
      () => 0.4,
      null,
      cleanAdmin,
      'patrol'
    );
    const normalNpcAllies = normalBattle.units.filter(
      (u) => u.side === 'ally' && !u.isPlayer
    );
    expect(normalNpcAllies.every((u) => u.raidNpcGearPct === undefined)).toBe(true);
  });

  it('6) Stage 2 Wave 2 (SENTINEL-4): spawns in the SAME battle with allies HP/SP/statuses kept, and triggers Dựng Lá Chắn at <= 50% HP', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const p1 = mustStart(pilot, 1, 'de', adminConfig);
    const s2 = onStageWin(p1, adminConfig);
    const battle = buildRaidStageBattleState({
      pilot: s2.pilot,
      adminConfig,
      rng: () => 0.4,
    })!;
    expect(battle.raid?.stage).toBe(2);
    expect(battle.raid?.wave).toBe(1);

    // Damage player and wipe all wave 1 enemies
    const pUnit = battle.units.find((u) => u.isPlayer)!;
    const damagedPlayerHp = Math.max(1, Math.floor(pUnit.derived.maxHp * 0.6));
    const damagedPlayerSp = 17;
    const preWave2 = {
      ...battle,
      units: battle.units.map((u) => {
        if (u.isPlayer) {
          return {
            ...u,
            hp: damagedPlayerHp,
            sp: damagedPlayerSp,
            statuses: [
              ...u.statuses,
              { type: 'atk_up' as const, turnsRemaining: 2, value: 10 },
            ],
          };
        }
        if (u.side === 'enemy') {
          return { ...u, hp: 0, shield: 0, alive: false };
        }
        return u;
      }),
    };

    const spawned = spawnRaidStage2Wave2(preWave2, s2.pilot, adminConfig);
    expect(spawned.raid?.wave).toBe(2);
    const keptPlayer = spawned.units.find((u) => u.isPlayer)!;
    expect(keptPlayer.hp).toBe(damagedPlayerHp);
    expect(keptPlayer.sp).toBe(damagedPlayerSp);
    expect(keptPlayer.statuses.some((s) => s.type === 'atk_up')).toBe(true);

    const sentinel = spawned.units.find((u) => u.raidRole === 'sentinel')!;
    expect(sentinel).toBeDefined();
    expect(sentinel.name).toContain('SENTINEL-4');

    // Drop Sentinel below 50% HP and 0 shield -> "Dựng Lá Chắn" refills shield to max
    const hurtUnits = spawned.units.map((u) =>
      u.id === sentinel.id
        ? { ...u, hp: Math.floor(u.derived.maxHp * 0.45), shield: 0 }
        : u
    );
    const checked = applyRaidPostActionChecks(
      spawned,
      spawned.units,
      hurtUnits,
      adminConfig
    );
    const afterSen = checked.units.find((u) => u.id === sentinel.id)!;
    expect(afterSen.shield).toBe(afterSen.derived.maxShield);
    expect(afterSen.raidSentinelShieldUsed).toBe(true);
  });

  it('7) Kemete phases & countdown loss: Phase 2 at <=70% spawns passive drain drones, Phase 3 at <35% zeroes shield/+30% ATK/starts countdown, countdown 0 -> raid_crash loss', () => {
    const { pilot: basePilot, adminConfig } = makeTestPilot(50);
    const pilot: PilotAccount = {
      ...basePilot,
      raids: { kemete: { unlockedMk: 3, barPct: 0, simLosses: {} } },
    };
    const p1 = mustStart(pilot, 3, 'de', adminConfig);
    const p2Start = onStageWin(p1, adminConfig).pilot;
    const p3Start = onStageWin(p2Start, adminConfig).pilot;
    const battle = buildRaidStageBattleState({
      pilot: p3Start,
      adminConfig,
      rng: () => 0.25,
    })!;
    const kemete = battle.units.find((u) => u.raidRole === 'kemete')!;
    expect(kemete).toBeDefined();
    expect(battle.raid?.kemetePhase).toBe(1);

    // Drop Kemete to 68% HP, 0 shield -> enters Phase 2
    const unitsAt68 = battle.units.map((u) =>
      u.id === kemete.id
        ? { ...u, hp: Math.floor(u.derived.maxHp * 0.68), shield: 0 }
        : u
    );
    const p2 = applyRaidPostActionChecks(
      battle,
      battle.units,
      unitsAt68,
      adminConfig
    );
    expect(p2.raid.kemetePhase).toBe(2);
    const p2Kemete = p2.units.find((u) => u.raidRole === 'kemete')!;
    expect(p2Kemete.shield).toBe(p2Kemete.derived.maxShield);
    const drainDrones = p2.units.filter((u) => u.raidRole === 'drain_drone' && u.alive);
    expect(drainDrones.length).toBe(DEFAULT_RAIDS_CONFIG.kemete.modes.de.drainDrones);
    const order = sortTurnOrder(p2.units);
    expect(drainDrones.every((d) => !order.includes(d.id))).toBe(true);
    expect(
      p2.logs.some((l) => String(l.params?.text ?? '').includes(KEMETE_PHASE2_LINE))
    ).toBe(true);

    // Drop Kemete to 30% HP -> enters Phase 3
    const baseAtkBeforeP3 = p2Kemete.derived.attackPower;
    const unitsAt30 = p2.units.map((u) =>
      u.id === kemete.id ? { ...u, hp: Math.floor(u.derived.maxHp * 0.3) } : u
    );
    const p3 = applyRaidPostActionChecks(
      { ...battle, units: p2.units, raid: p2.raid },
      p2.units,
      unitsAt30,
      adminConfig
    );
    expect(p3.raid.kemetePhase).toBe(3);
    const p3Kemete = p3.units.find((u) => u.raidRole === 'kemete')!;
    expect(p3Kemete.shield).toBe(0);
    expect(p3Kemete.derived.maxShield).toBe(0);
    expect(p3Kemete.derived.attackPower).toBe(Math.round(baseAtkBeforeP3 * 1.3));
    expect(p3.raid.kemeteCountdown).toBe(DEFAULT_RAIDS_CONFIG.countdownRounds);
    expect(
      p3.logs.some((l) => String(l.params?.text ?? '').includes(KEMETE_PHASE3_LINE))
    ).toBe(true);
    expect(p3.units.filter((u) => u.raidRole === 'guard_drone').length).toBe(1);

    // Countdown reaching 0 triggers crashLost
    const lastRound = {
      ...battle,
      units: p3.units,
      raid: { ...p3.raid, kemeteCountdown: 1 },
    };
    const crashed = onRaidRoundStart(lastRound, 2, adminConfig);
    expect(crashed.crashLost).toBe(true);
    expect(crashed.raid.kemeteCountdown).toBe(0);
  });

  it('8) Kemete shield break & stun immunity: Siege deals x3 shield damage, breaking shield cancels laser telegraph, skips next action, adds +50% damage taken, and CC02 stun is resisted', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const p1 = mustStart(pilot, 1, 'de', adminConfig);
    const p2 = onStageWin(p1, adminConfig).pilot;
    const p3 = onStageWin(p2, adminConfig).pilot;
    const battle = buildRaidStageBattleState({
      pilot: p3,
      adminConfig,
      rng: () => 0.3,
    })!;
    const kemete = battle.units.find((u) => u.raidRole === 'kemete')!;
    const siegeAlly = battle.units.find(
      (u) => u.side === 'ally' && u.classId === 'siege'
    )!;
    const strikerAlly = battle.units.find(
      (u) => u.side === 'ally' && u.classId === 'striker'
    )!;

    // Stun immunity (CC02)
    const cc02 = getStatusEntry('CC02')!;
    const stunRes = applyStatusWithMeta([], cc02, {
      turns: 1,
      targetUnit: kemete,
    });
    expect(stunRes.applied).toBe(false);
    expect(stunRes.resisted).toBe(true);

    // Siege deals x3 shield damage to Kemete vs non-Siege
    const kemeteHighShield = {
      ...kemete,
      shield: 50000,
      derived: { ...kemete.derived, maxShield: 50000, defenseRating: 0, dodgeChance: 0 },
    };
    const siegeAttacker = {
      ...siegeAlly,
      derived: { ...siegeAlly.derived, critChance: 0, armorPiercePct: 0, accuracyPct: 100 },
    };
    const strikerAttacker = {
      ...strikerAlly,
      derived: { ...strikerAlly.derived, critChance: 0, armorPiercePct: 0, accuracyPct: 100 },
    };
    const fixedOpts = {
      ignoreDef: true,
      round: 1,
      actionMeta: { skillId: 'basic', hitIndex: 0, totalHits: 1 },
      tag: 'ATTACK' as const,
      adminConfig,
      rng: () => 0.5,
    };
    const hitBySiege = applyDamageToUnit(
      [siegeAttacker, kemeteHighShield],
      siegeAttacker,
      kemeteHighShield,
      100,
      fixedOpts
    );
    const hitByStriker = applyDamageToUnit(
      [strikerAttacker, kemeteHighShield],
      strikerAttacker,
      kemeteHighShield,
      100,
      fixedOpts
    );
    const siegeShieldLost = kemeteHighShield.shield - hitBySiege.targetAfter.shield;
    const strikerShieldLost = kemeteHighShield.shield - hitByStriker.targetAfter.shield;
    expect(siegeShieldLost).toBe(strikerShieldLost * 3);

    // Breaking shield cancels active laser telegraph & sets skip + broken
    const prevUnitsWithShield = battle.units.map((u) =>
      u.id === kemete.id ? { ...u, shield: 500 } : u
    );
    const nextUnitsZeroShield = battle.units.map((u) =>
      u.id === kemete.id ? { ...u, shield: 0 } : u
    );
    const withLaserTelegraph = {
      ...battle,
      raid: {
        ...battle.raid!,
        telegraph: {
          source: 'kemete_laser' as const,
          rows: ['front' as const],
          row: 'front' as const,
          round: 1,
          label: 'Quét Laser',
        },
      },
      units: prevUnitsWithShield,
    };
    const broken = applyRaidPostActionChecks(
      withLaserTelegraph,
      prevUnitsWithShield,
      nextUnitsZeroShield,
      adminConfig
    );
    expect(broken.raid.telegraph).toBeNull();
    expect(broken.raid.kemeteSkipNextAction).toBe(true);
    const brokenKemete = broken.units.find((u) => u.raidRole === 'kemete')!;
    expect(brokenKemete.raidBrokenActive).toBe(true);

    // Broken Kemete takes +50% damage
    const intactNoShield = {
      ...brokenKemete,
      shield: 0,
      raidBrokenActive: false,
      derived: { ...brokenKemete.derived, defenseRating: 0, dodgeChance: 0 },
    };
    const brokenNoShield = { ...intactNoShield, raidBrokenActive: true };
    const normalHit = applyDamageToUnit(
      [strikerAttacker, intactNoShield],
      strikerAttacker,
      intactNoShield,
      200,
      fixedOpts
    );
    const brokenHit = applyDamageToUnit(
      [strikerAttacker, brokenNoShield],
      strikerAttacker,
      brokenNoShield,
      200,
      fixedOpts
    );
    expect(brokenHit.damageDealt).toBe(Math.round(normalHit.damageDealt * 1.5));

    // Next Kemete turn is skipped
    const skipRes = resolveKemeteRaidTurn(
      { ...battle, units: broken.units, raid: broken.raid },
      brokenKemete.id,
      adminConfig
    );
    expect(skipRes.handled).toBe(true);
    expect(skipRes.raid.kemeteSkipNextAction).toBe(false);
  });

  it('9) HIGHER CLASS bar: +5 / -5 only at dia_nguc top unlockedMk, single lost try unchanged, reaching 100 unlocks MK+1 and resets bar to 0', () => {
    const { pilot: basePilot, adminConfig } = makeTestPilot(50);
    const pilot95: PilotAccount = {
      ...basePilot,
      raids: { kemete: { unlockedMk: 1, barPct: 95, simLosses: {} } },
    };

    // Non-dia_nguc win changes nothing
    const easyRun = mustStart(pilot95, 1, 'de', adminConfig);
    const easyDone = onStageWin(
      onStageWin(onStageWin(easyRun, adminConfig).pilot, adminConfig).pilot,
      adminConfig
    );
    expect(getPilotRaidProgress(easyDone.pilot).barPct).toBe(95);
    expect(getPilotRaidProgress(easyDone.pilot).unlockedMk).toBe(1);

    // Single lost try in dia_nguc changes nothing
    const hellRun = mustStart(pilot95, 1, 'dia_nguc', adminConfig);
    const singleLoss = onStageLoss(hellRun, adminConfig);
    expect(singleLoss.missionFailed).toBe(false);
    expect(getPilotRaidProgress(singleLoss.pilot).barPct).toBe(95);

    // 3rd loss (MISSION FAILED) drops bar by -5 (95 -> 90)
    const loss2 = onStageLoss(singleLoss.pilot, adminConfig);
    const missionFail = onStageLoss(loss2.pilot, adminConfig);
    expect(missionFail.missionFailed).toBe(true);
    expect(getPilotRaidProgress(missionFail.pilot).barPct).toBe(90);

    // Set bar to 95 and win dia_nguc MK I -> hits 100 -> unlocks MK II, bar resets to 0
    const readyPilot: PilotAccount = {
      ...missionFail.pilot,
      raids: { kemete: { unlockedMk: 1, barPct: 95, simLosses: {} } },
    };
    const r = mustStart(readyPilot, 1, 'dia_nguc', adminConfig);
    const w1 = onStageWin(r, adminConfig).pilot;
    const w2 = onStageWin(w1, adminConfig).pilot;
    const w3 = onStageWin(w2, adminConfig);
    expect(w3.unlockedNewMk).toBe(2);
    expect(getPilotRaidProgress(w3.pilot).unlockedMk).toBe(2);
    expect(getPilotRaidProgress(w3.pilot).barPct).toBe(0);

    // Lower MK (MK I when unlockedMk=2) win in dia_nguc does NOT move bar
    const lowMkRun = mustStart(w3.pilot, 1, 'dia_nguc', adminConfig);
    const lowW3 = onStageWin(
      onStageWin(onStageWin(lowMkRun, adminConfig).pilot, adminConfig).pilot,
      adminConfig
    );
    expect(getPilotRaidProgress(lowW3.pilot).barPct).toBe(0);
  });

  it('10) Normal battle supply works in a raid battle via useBattleSupply and deducts stock exactly once', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const supplyId = 'sup_hp_t1';
    const seededPilot: PilotAccount = {
      ...pilot,
      gears: {
        ...pilot.gears,
        striker: {
          ...pilot.gears.striker,
          supplyLoadout: [supplyId],
        },
      },
      consumables: [
        {
          id: 'con_sup_hp_t1',
          kind: 'battle_supply',
          templateId: supplyId,
          quantity: 3,
        },
      ],
    };
    useGameStore.setState({
      pilot: seededPilot,
      adminConfig,
      battle: null,
    });
    const startRes = useGameStore.getState().startRaid(1, 'de', 'kemete');
    expect(startRes.ok).toBe(true);
    const battle = useGameStore.getState().launchRaidStage('kemete');
    expect(battle).not.toBeNull();

    const playerUnit = battle!.units.find((u) => u.isPlayer)!;
    const halfHp = Math.max(1, Math.floor(playerUnit.derived.maxHp * 0.5));
    useGameStore.setState({
      battle: {
        ...battle!,
        activeTurnIndex: 0,
        turnOrder: [
          playerUnit.id,
          ...battle!.turnOrder.filter((id) => id !== playerUnit.id),
        ],
        units: battle!.units.map((u) =>
          u.id === playerUnit.id ? { ...u, hp: halfHp } : u
        ),
      },
    });

    useGameStore.getState().useBattleSupply(supplyId);
    const afterState = useGameStore.getState();
    const stock =
      afterState.pilot.consumables?.find((c) => c.templateId === supplyId)
        ?.quantity ?? 0;
    expect(stock).toBe(2);
    const healedPlayer = afterState.battle?.units.find((u) => u.isPlayer);
    expect(healedPlayer!.hp).toBeGreaterThan(halfHp);
  });

  it('11) Reward table: base + step + override, raid tier, MK bonus, and Stage 3 drops (1 equipment + 1 supply box + rolled boxes)', () => {
    expect(
      evalRaidRewardRow(DEFAULT_RAID_REWARDS_CONFIG.ifPoints, 'kho', { round: true })
    ).toBe(32);
    const overridden = {
      ...DEFAULT_RAID_REWARDS_CONFIG.ifPoints,
      override: { kho: 99 },
    };
    expect(evalRaidRewardRow(overridden, 'kho', { round: true })).toBe(99);
    expect(getRaidMkBonusMult(3, 25)).toBeCloseTo(1.5, 5);

    const { pilot, adminConfig } = makeTestPilot(50);
    const cleanAdmin: AdminConfig = { ...adminConfig, events: [] };
    const preview = getRaidRewardPreview('kemete', 3, 'dia_nguc', {
      pilot,
      adminConfig: cleanAdmin,
    });
    expect(preview.supplyBoxQty).toBe(1);
    expect(preview.mkCurrencyMult).toBeCloseTo(1.5, 5);

    const drops = rollRaidStage3Drops(preview, [], {
      playerLevel: 50,
      playerClassId: 'striker',
      adminConfig: cleanAdmin,
      rng: () => 0.01,
    });
    expect(drops.equipmentDrop).toBeDefined();
    expect(
      drops.boxesGranted.some(
        (b) => b.id === preview.boxIds.supplyBoxId && b.qty === 1
      )
    ).toBe(true);
    expect(drops.consumables.length).toBeGreaterThanOrEqual(1);
  });

  it('12) Bonus wins: x5 whole-run IF-Points (paying missing stage 1-2 share at stage 3), decrements winsLeft, and resets when period advances', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const cleanAdmin: AdminConfig = { ...adminConfig, events: [] };
    const preview = getRaidRewardPreview('kemete', 1, 'de', {
      pilot,
      adminConfig: cleanAdmin,
      worldMonthIndex: 0,
    });
    expect(preview.bonusWin.winsLeft).toBe(1);
    expect(preview.bonusWin.mult).toBe(5);

    const p1 = computeStageIfPointsPayout(preview, 1, 0);
    const p2 = computeStageIfPointsPayout(preview, 2, p1.nextStageIfPaid);
    const p3 = computeStageIfPointsPayout(preview, 3, p2.nextStageIfPaid);
    expect(p3.bonusWinApplied).toBe(true);
    expect(p1.ifPointsGained + p2.ifPointsGained + p3.ifPointsGained).toBe(
      preview.bonusRunIfPoints
    );

    const pilotAfterClear: PilotAccount = {
      ...pilot,
      raids: {
        kemete: {
          unlockedMk: 1,
          barPct: 0,
          simLosses: {},
          bonusClears: { [preview.bonusWin.key]: 1 },
        },
      },
    };
    const month5Status = getRaidBonusWinStatus(
      pilotAfterClear,
      'kemete',
      1,
      'de',
      cleanAdmin,
      5
    );
    expect(month5Status.winsLeft).toBe(0);
    expect(month5Status.monthsUntilReset).toBe(7);

    const month12Status = getRaidBonusWinStatus(
      pilotAfterClear,
      'kemete',
      1,
      'de',
      cleanAdmin,
      12
    );
    expect(month12Status.winsLeft).toBe(1);
    expect(month12Status.period).toBe(1);

    const lobby = getRaidLobbyView(pilotAfterClear, 1, 'de', cleanAdmin);
    expect(lobby.mode).toBe('de');
    expect(lobby.allies.length).toBe(6);
  });

  it('13) Isolated raid finalize leaves bases, nation funds, captured sectors, and campaignMonth untouched; non-raid battle remains deterministic', () => {
    const { pilot, adminConfig } = makeTestPilot(50);
    const cleanAdmin: AdminConfig = { ...adminConfig, events: [] };
    useGameStore.setState({
      pilot,
      adminConfig: cleanAdmin,
      battle: null,
    });

    const beforeMonth = pilot.campaignMonth;
    const beforeCaptured = [...pilot.capturedSectorIds];
    const beforeBasesJson = JSON.stringify(pilot.baseStates ?? {});
    const beforeNationFund = pilot.nationFund ?? 0;
    const beforeNationWp = pilot.nationWp ?? 0;

    useGameStore.getState().startRaid(1, 'de', 'kemete');
    const b = useGameStore.getState().launchRaidStage('kemete');
    expect(b).not.toBeNull();
    useGameStore.getState().forceWinBattle();

    const afterPilot = useGameStore.getState().pilot;
    expect(afterPilot.campaignMonth).toBe(beforeMonth);
    expect(afterPilot.capturedSectorIds).toEqual(beforeCaptured);
    expect(JSON.stringify(afterPilot.baseStates ?? {})).toBe(beforeBasesJson);
    expect(afterPilot.nationFund ?? 0).toBe(beforeNationFund);
    expect(afterPilot.nationWp ?? 0).toBe(beforeNationWp);
    expect(afterPilot.ifPoints ?? 0).toBeGreaterThan(0);
    expect(afterPilot.raids?.kemete?.run?.stage).toBe(2);

    const normalA = createInitialBattleState(
      pilot,
      pilot.unlockedSectorIds[0],
      () => 0.4,
      null,
      cleanAdmin,
      'patrol'
    );
    expect(normalA.kind).toBe('patrol');
    expect(normalA.raid).toBeUndefined();
    expect(sanitizeRaidsConfig(cleanAdmin.raids).enabled).toBe(true);
  });
});
