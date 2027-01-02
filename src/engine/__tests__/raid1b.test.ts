import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cloneRaidsConfig,
  DEFAULT_RAIDS_CONFIG,
  sanitizeRaidsConfig,
} from '../../data/raids';
import { useGameStore as S } from '../../store/useGameStore';
import type {
  AdminConfig,
  BattleState,
  CombatUnit,
  MechClassId,
  PilotAccount,
  RaidGearSpec,
  RaidModeId,
  RaidStageNumber,
} from '../../types/game';
import { resolveUnitAction } from '../combat';
import { generateItemInstance } from '../equipment';
import { EQUIPMENT_SLOTS } from '../../data/items';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import {
  buildRaidAllyRosterSpecs,
  buildRaidStageBattleState,
  createSeededRng,
  getPilotRaidProgress,
  getRaidCatalog,
  getRaidLobbyView,
  getRaidNpcGearRange,
  sanitizePilotRaids,
  startRaidRun,
} from '../raid';
import {
  applyRaidPostActionChecks,
  getRaidTelegraphs,
  RAID_BASIC_ATTACK_MULT,
  resolveKemeteRaidTurn,
  resolveSentinelRaidTurn,
} from '../raidKemete';
import { getRequiredGearLevelForSkillLevel, getSkillsForClass } from '../skills';
import { generateNpcAllocations } from '../stats';

const CLASSES: MechClassId[] = ['striker', 'interceptor', 'siege', 'support'];

/** Commander of a class and level, points spent, skills learned, optional full set of one gear step. */
function makeCommander(
  classId: MechClassId,
  level: number,
  gear: RaidGearSpec | null,
  rng: () => number = createSeededRng(7)
): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const adminConfig = createDefaultAdminConfig();
  const pilot = createFreshCampaignState('Chỉ huy', classId).pilot;
  const base = pilot.gears[classId];
  const equipped = { ...base.equipped } as Record<string, string | null>;
  for (const k of Object.keys(equipped)) equipped[k] = null;
  const inventory: PilotAccount['inventory'] = [];
  if (gear) {
    for (const slot of EQUIPMENT_SLOTS) {
      const item = generateItemInstance(
        {
          slot,
          rarity: gear.rarity,
          enchantLevel: gear.enchant,
          requiredLevel: level,
          classRestriction: classId,
          itemLevels: adminConfig.itemLevels,
        },
        rng
      );
      inventory.push(item);
      equipped[slot] = item.instanceId;
    }
  }
  const skills = getSkillsForClass(classId, adminConfig).filter(
    (s) => s.unlockLevel <= level
  );
  const skillLevels: Record<string, number> = {};
  for (const s of skills) {
    let n = 1;
    while (
      n < 20 &&
      getRequiredGearLevelForSkillLevel(s, n + 1, adminConfig) <= level
    ) {
      n += 1;
    }
    skillLevels[s.id] = n;
  }
  return {
    adminConfig,
    pilot: {
      ...pilot,
      activeGearId: classId,
      inventory,
      gears: {
        ...pilot.gears,
        [classId]: {
          ...base,
          level,
          unspentPoints: 0,
          allocatedPoints: generateNpcAllocations(classId, level, rng),
          equipped: equipped as typeof base.equipped,
          skillLevels,
          equippedSkillBar: skills
            .filter((s) => s.category !== 'passive')
            .slice(0, 6)
            .map((s) => s.id),
          equippedPassives: skills
            .filter((s) => s.category === 'passive')
            .slice(0, 2)
            .map((s) => s.id),
        },
      },
    },
  };
}

function startAt(
  pilot: PilotAccount,
  mode: RaidModeId,
  stage: RaidStageNumber,
  adminConfig: AdminConfig,
  tryNo = 1
): PilotAccount {
  const res = startRaidRun(pilot, 1, mode, adminConfig);
  if (!res.ok) throw new Error(res.reason);
  const kemete = res.pilot.raids!.kemete!;
  return {
    ...res.pilot,
    raids: {
      ...res.pilot.raids,
      kemete: { ...kemete, run: { ...kemete.run!, stage, tryNo } },
    },
  };
}

function bossBattle(mode: RaidModeId = 'de'): {
  battle: BattleState;
  boss: CombatUnit;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const made = makeCommander('striker', 45, { rarity: 'epic', enchant: 0 });
  const pilot = startAt(made.pilot, mode, 3, made.adminConfig);
  const battle = buildRaidStageBattleState({
    pilot,
    adminConfig: made.adminConfig,
    rng: createSeededRng(1),
  })!;
  return {
    battle,
    boss: battle.units.find((u) => u.raidRole === 'kemete')!,
    pilot,
    adminConfig: made.adminConfig,
  };
}

const patchUnit = (
  b: BattleState,
  id: string,
  patch: (u: CombatUnit) => CombatUnit
): BattleState => ({
  ...b,
  units: b.units.map((u) => (u.id === id ? patch(u) : u)),
});

/** Turns a stage 3 battle into a field with 2 SENTINEL-4 (KEMETE removed). */
function sentinelBattle(): {
  battle: BattleState;
  ids: string[];
  adminConfig: AdminConfig;
} {
  const { battle, boss, adminConfig } = bossBattle();
  const ids = ['s4_1', 's4_2'];
  return {
    ids,
    adminConfig,
    battle: {
      ...battle,
      raid: { ...battle.raid!, stage: 2, wave: 2, wave2Spawned: true },
      units: [
        ...battle.units.filter((u) => u.side === 'ally'),
        ...ids.map((id) => ({
          ...boss,
          id,
          name: id,
          raidRole: 'sentinel' as const,
          raidActionCounter: 0,
        })),
      ],
    },
  };
}

/** Plays the store battle to its end with the normal auto pilot. */
function playToEnd(): BattleState {
  for (let n = 0; n < 20_000; n++) {
    const b = S.getState().battle;
    if (!b || b.summary) break;
    const actor = b.units.find((u) => u.id === b.turnOrder[b.activeTurnIndex]);
    if (actor?.isPlayer && actor.alive) S.getState().performAutoPlayerTurn();
    if (S.getState().battle === b) S.getState().performAiTurn();
    if (S.getState().battle === b) break;
  }
  return S.getState().battle!;
}

function simulateBoss(
  mode: RaidModeId,
  classId: MechClassId,
  level: number,
  gear: RaidGearSpec,
  seed: number
): { won: boolean; rounds: number } {
  const rng = createSeededRng(seed);
  vi.spyOn(Math, 'random').mockImplementation(rng);
  const { pilot, adminConfig } = makeCommander(classId, level, gear, rng);
  const started = startRaidRun(pilot, 1, mode, adminConfig, {
    runSeed: seed * 7919,
  });
  if (!started.ok) throw new Error(started.reason);
  const kemete = started.pilot.raids!.kemete!;
  S.setState({
    adminConfig,
    battle: null,
    autoBattleEnabled: true,
    skipAnimations: true,
    pilot: {
      ...started.pilot,
      raids: { kemete: { ...kemete, run: { ...kemete.run!, stage: 3 } } },
    },
  });
  S.getState().launchRaidStage();
  const end = playToEnd();
  vi.restoreAllMocks();
  return { won: end.summary?.outcome === 'victory', rounds: end.round };
}

afterEach(() => {
  vi.restoreAllMocks();
  S.setState({ battle: null });
});

describe('RAID-1-ENGINE-B', () => {
  it('1) a KEMETE hit uses the basic attack multiplier 2.15 and is a visible shot', () => {
    const { battle, boss, adminConfig } = bossBattle();
    expect(RAID_BASIC_ATTACK_MULT).toBe(2.15);
    // Action 2 in phase 2 = system hack + exactly one normal attack
    const plain: BattleState = {
      ...battle,
      units: battle.units.map((u) => ({
        ...u,
        sp: 0,
        shield: 0,
        hp: 1e9,
        derived: {
          ...u.derived,
          maxHp: 1e9,
          defenseRating: 0,
          dodgeChance: 0,
          critChance: 0,
        },
      })),
      raid: {
        ...battle.raid!,
        kemetePhase: 2,
        kemeteActionCount: 1,
        kemeteLastTickRound: 1,
      },
    };
    const rng = () => 0.5;
    const res = resolveKemeteRaidTurn(plain, boss.id, adminConfig, rng);
    const hit = res.events.find((e) => (e.hpDamage ?? 0) > 0)!;
    const basic = resolveUnitAction(
      plain.units,
      boss.id,
      'attack',
      hit.targetId!,
      1,
      adminConfig,
      rng
    ).events.find((e) => e.targetId === hit.targetId && (e.hpDamage ?? 0) > 0)!;
    expect(hit.hpDamage! / basic.hpDamage!).toBeCloseTo(1, 1);
    expect(res.fxEvents?.[0]?.toUnitIds).toEqual([hit.targetId]);
  });

  it('2) a 2-turn debuff on KEMETE lasts 2 rounds, not 2 actions; burn is 10% of the normal value and a normal boss is unchanged', () => {
    const { battle, boss, adminConfig } = bossBattle('dia_nguc');
    let b = patchUnit(battle, boss.id, (u) => ({
      ...u,
      statuses: [
        { type: 'def_down', turnsRemaining: 2, isDebuff: true, magnitude: 0.1 },
      ],
    }));
    const debuffed = () =>
      b.units
        .find((u) => u.id === boss.id)!
        .statuses.some((s) => s.type === 'def_down' && s.turnsRemaining > 0);
    const act = (round: number) => {
      b = { ...b, round };
      const r = resolveKemeteRaidTurn(b, boss.id, adminConfig, createSeededRng(3));
      b = { ...b, units: r.units, raid: r.raid };
    };
    act(1);
    act(1);
    act(1);
    expect(debuffed()).toBe(true);
    act(2);
    act(3);
    expect(debuffed()).toBe(false);

    const burnLoss = (dotMult: number | undefined) => {
      const unit: CombatUnit = {
        ...boss,
        shield: 0,
        raidDotMult: dotMult,
        statuses: [
          { type: 'burn', turnsRemaining: 3, isDebuff: true, magnitude: 0.04 },
        ],
      };
      const after = resolveUnitAction(
        [...battle.units.filter((u) => u.side === 'ally'), unit],
        boss.id,
        'defend',
        null,
        1,
        adminConfig,
        () => 0.5
      ).updatedUnits.find((u) => u.id === boss.id)!;
      return unit.hp - after.hp;
    };
    expect(boss.raidDotMult).toBeCloseTo(0.1);
    expect(burnLoss(undefined)).toBeGreaterThan(boss.derived.maxHp * 0.03);
    expect(burnLoss(0.1) / burnLoss(undefined)).toBeCloseTo(0.1, 2);
  });

  it('3) a stunned SENTINEL-4 loses its turn and its sweep counter does not move', () => {
    const { battle, ids, adminConfig } = sentinelBattle();
    const stunned = patchUnit(battle, ids[0], (u) => ({
      ...u,
      raidActionCounter: 2,
      statuses: [
        {
          type: 'registry_effect',
          registryId: 'CC02',
          turnsRemaining: 1,
          isDebuff: true,
        },
      ],
    }));
    const res = resolveSentinelRaidTurn(
      stunned,
      ids[0],
      adminConfig,
      createSeededRng(2)
    );
    expect(res.handled).toBe(true);
    expect(res.events.some((e) => e.type === 'stunned')).toBe(true);
    expect(res.events.some((e) => e.type === 'attack')).toBe(false);
    expect(res.units.find((u) => u.id === ids[0])!.raidActionCounter).toBe(2);
  });

  it('4) no second shield break while the shield stays under 10%; over 10% it counts again', () => {
    const { battle, boss, adminConfig } = bossBattle();
    const max = boss.derived.maxShield;
    const setShield = (b: BattleState, shield: number) =>
      patchUnit(b, boss.id, (u) => ({ ...u, shield }));
    const step = (b: BattleState, from: number, to: number): BattleState => {
      const prev = setShield(b, from);
      const r = applyRaidPostActionChecks(
        prev,
        prev.units,
        setShield(b, to).units,
        adminConfig
      );
      return {
        ...b,
        units: r.units,
        raid: { ...r.raid, kemeteSkipNextAction: r.raid.kemeteSkipNextAction },
      };
    };
    const unskip = (b: BattleState): BattleState => ({
      ...b,
      raid: { ...b.raid!, kemeteSkipNextAction: false },
    });
    let b = step(battle, max, 0);
    expect(b.raid!.kemeteSkipNextAction).toBe(true);
    b = step(unskip(b), Math.round(max * 0.05), 0);
    expect(b.raid!.kemeteSkipNextAction).toBe(false);
    b = step(b, Math.round(max * 0.05), Math.round(max * 0.2));
    b = step(b, Math.round(max * 0.2), 0);
    expect(b.raid!.kemeteSkipNextAction).toBe(true);
  });

  it('5) a saved config with the untouched old numbers is upgraded once, an edited value is kept', () => {
    const old = structuredClone(cloneRaidsConfig()) as unknown as Record<
      string,
      unknown
    > & { kemete: { modes: Record<RaidModeId, Record<string, unknown>> } };
    delete old.tuneVersion;
    delete old.bossDotPct;
    Object.assign(old.kemete.modes.de, { bossHpShieldMult: 1, bossAtkMult: 1 });
    Object.assign(old.kemete.modes.kho, { bossHpShieldMult: 9, bossAtkMult: 1.3 });
    const clean = sanitizeRaidsConfig(old);
    const def = DEFAULT_RAIDS_CONFIG.kemete.modes;
    expect(clean.kemete.modes.de.bossHpShieldMult).toBe(def.de.bossHpShieldMult);
    expect(clean.kemete.modes.kho.bossHpShieldMult).toBe(9);
    expect(clean.kemete.modes.kho.bossAtkMult).toBe(1.3);
    expect(clean.bossDotPct).toBe(10);
    expect(sanitizeRaidsConfig(structuredClone(clean))).toEqual(clean);
  });

  it('6) leaving an unfinished raid battle costs exactly one try, by any way out', () => {
    const { pilot, adminConfig } = makeCommander('striker', 20, null);
    const progress = () => getPilotRaidProgress(S.getState().pilot);
    const reset = (tryNo = 1) =>
      S.setState({
        pilot: startAt(pilot, 'de', 1, adminConfig, tryNo),
        adminConfig,
        battle: null,
      });

    reset();
    S.getState().launchRaidStage();
    // A second launch cannot throw the running battle away
    expect(S.getState().launchRaidStage()).toBeNull();
    expect(S.getState().startRaid(1, 'de')).toEqual({ ok: false, reason: 'battle' });
    S.getState().returnToHangar();
    expect(S.getState().battle).toBeNull();
    expect(progress().run?.tryNo).toBe(2);
    expect(progress().simLosses['1:de']).toBe(1);
    S.getState().returnToHangar();
    expect(progress().run?.tryNo).toBe(2);

    // Retreat shows the result first; going home after it does not count again
    S.getState().launchRaidStage();
    S.getState().retreatBattle();
    S.getState().returnToHangar();
    expect(progress().run?.tryNo).toBe(3);

    // Third loss = mission failed, once
    S.getState().launchRaidStage();
    S.getState().returnToHangar();
    expect(progress().run).toBeUndefined();
    expect(progress().simLosses['1:de']).toBe(3);
    expect(progress().runsStarted).toBe(1);

    // Abandon inside a battle: one lost try, one ended run
    reset(3);
    S.getState().launchRaidStage();
    S.getState().abandonRaid();
    expect(progress().run).toBeUndefined();
    expect(progress().simLosses['1:de']).toBe(1);
    expect(progress().runsStarted).toBe(1);
  });

  it('7) the lobby team is the team that fights, and re-opening the lobby never changes it', () => {
    const { pilot, adminConfig } = makeCommander('support', 30, {
      rarity: 'rare',
      enchant: 0,
    });
    const team = (p: PilotAccount) =>
      getRaidLobbyView(p, 1, 'trung_binh', adminConfig).allies.map(
        (a) => `${a.name}|${a.classId}|${a.isPlayer ? '' : a.gearPct}`
      );
    const before = team(pilot);
    expect(team(pilot)).toEqual(before);
    const res = startRaidRun(pilot, 1, 'trung_binh', adminConfig);
    if (!res.ok) throw new Error(res.reason);
    expect(team(res.pilot)).toEqual(before);
    const battle = buildRaidStageBattleState({ pilot: res.pilot, adminConfig })!;
    expect(
      battle.units
        .filter((u) => u.side === 'ally')
        .map((u) => `${u.name}|${u.classId}|${u.raidNpcGearPct ?? ''}`)
        .sort()
    ).toEqual([...before].sort());

    // The next run brings another team
    S.setState({ pilot: res.pilot, adminConfig, battle: null });
    S.getState().abandonRaid();
    expect(team(S.getState().pilot)).not.toEqual(before);
  });

  it('8) catalog: 6 raids, one clear opens the next card, locked or coming raids are refused', () => {
    const { pilot, adminConfig } = makeCommander('striker', 60, null);
    const rows = getRaidCatalog(pilot, adminConfig);
    expect(rows.map((r) => r.id)).toEqual([
      'kemete',
      'tiamat',
      'apophis',
      'surtr',
      'kronos',
      'nihil',
    ]);
    expect(rows.map((r) => r.unlocked)).toEqual([true, false, false, false, false, false]);
    expect(rows[1].lockedBy).toBe('kemete');
    expect(rows.filter((r) => r.playable)).toHaveLength(1);

    S.setState({
      pilot: startAt(pilot, 'de', 3, adminConfig),
      adminConfig,
      battle: null,
    });
    S.getState().launchRaidStage();
    S.getState().forceWinBattle();
    expect(S.getState().battle?.summary?.raid?.unlockedRaidId).toBe('tiamat');
    const after = S.getState().pilot;
    expect(after.raids?.kemete?.clears).toBe(1);
    expect(getRaidCatalog(after, adminConfig).map((r) => r.unlocked)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    // Opened but without a battle yet
    expect(startRaidRun(after, 1, 'de', adminConfig, { raidId: 'tiamat' })).toEqual({
      ok: false,
      reason: 'raid_locked',
    });
    expect(
      getRaidLobbyView(after, 1, 'de', adminConfig, { raidId: 'apophis' })
    ).toMatchObject({ rejectReason: 'raid_locked', minLevel: 30 });
    // Saved data keeps every id and the two new counters
    const saved = { ...after.raids, tiamat: { unlockedMk: 2, clears: 1 } };
    const clean = sanitizePilotRaids(saved);
    expect(clean?.kemete).toMatchObject({ clears: 1, runsStarted: 1 });
    expect(clean?.tiamat).toMatchObject({ unlockedMk: 2, clears: 1 });
  });

  it('9) gear advice: one step up per MK, 0 difference with the recommended set, no gear has no step', () => {
    const { pilot, adminConfig } = makeCommander('siege', 45, {
      rarity: 'epic',
      enchant: 0,
    });
    const view = (p: PilotAccount, mk: number) =>
      getRaidLobbyView(p, mk, 'dia_nguc', adminConfig);
    expect([1, 2, 3, 4, 5].map((mk) => view(pilot, mk).recommendedGear)).toEqual([
      { rarity: 'epic', enchant: 0 },
      { rarity: 'epic', enchant: 3 },
      { rarity: 'legendary', enchant: 0 },
      { rarity: 'legendary', enchant: 5 },
      { rarity: 'legendary', enchant: 5, ifTier: 1 },
    ]);
    expect(view(pilot, 1)).toMatchObject({
      gearStepDiff: 0,
      commanderGear: { rarity: 'epic', enchant: 0 },
      maxTry: 3,
      bar: { isTop: true },
      otherRun: null,
    });
    expect(view(pilot, 3).gearStepDiff).toBe(-2);
    expect(view({ ...pilot, inventory: [] }, 1).commanderGear).toBeNull();

    const running = startAt(pilot, 'de', 2, adminConfig);
    expect(view(running, 1).otherRun).toMatchObject({ mode: 'de', stage: 2 });
    expect(getRaidLobbyView(running, 1, 'de', adminConfig).otherRun).toBeNull();
    expect(
      getRaidLobbyView(pilot, 1, 'de', adminConfig, { battleActive: true })
        .rejectReason
    ).toBe('battle');
  });

  it('10) getRaidTelegraphs lists the laser and every SENTINEL-4 sweep; log lines use the row names', () => {
    const { battle, boss, adminConfig } = bossBattle();
    expect(getRaidTelegraphs(battle)).toEqual([]);
    const third = resolveKemeteRaidTurn(
      { ...battle, raid: { ...battle.raid!, kemeteActionCount: 2 } },
      boss.id,
      adminConfig,
      createSeededRng(4)
    );
    const laser = getRaidTelegraphs({ raid: third.raid });
    expect(laser).toHaveLength(1);
    expect(laser[0]).toMatchObject({ source: 'kemete_laser', labelVi: 'Quét Laser' });
    const text = third.logs.map((l) => String(l.params?.text ?? '')).join('\n');
    expect(text).toMatch(/Tiền tuyến|Trung tuyến|Hậu tuyến/);
    expect(text).not.toMatch(/front|middle|back/);

    // The laser hits that row and returns one shot with all its targets
    const fourth = resolveKemeteRaidTurn(
      { ...battle, units: third.units, raid: third.raid },
      boss.id,
      adminConfig,
      createSeededRng(4)
    );
    const inRow = third.units.filter(
      (u) => u.side === 'ally' && u.alive && u.row === laser[0].rows[0]
    );
    expect(fourth.fxEvents?.[0]?.toUnitIds).toEqual(inRow.map((u) => u.id));

    const s4 = sentinelBattle();
    let b = s4.battle;
    for (const id of s4.ids) {
      b = patchUnit(b, id, (u) => ({ ...u, raidActionCounter: 2 }));
      const r = resolveSentinelRaidTurn(b, id, adminConfig, createSeededRng(6));
      b = { ...b, units: r.units, raid: r.raid };
    }
    expect(getRaidTelegraphs(b).map((tg) => tg.source)).toEqual([
      'sentinel',
      'sentinel',
    ]);
  });

  it('11) NPC gear does not depend on the class of the commander, and drops to the standard half without gear', () => {
    const avgSiege = (classId: MechClassId, geared: boolean) => {
      let sum = 0;
      let count = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const { pilot, adminConfig } = makeCommander(
          classId,
          35,
          geared ? { rarity: 'rare', enchant: 3 } : null,
          createSeededRng(seed)
        );
        const { roster } = buildRaidAllyRosterSpecs({
          pilot,
          mk: 1,
          mode: 'kho',
          runSeed: seed * 101,
          simLosses: 0,
          adminConfig,
        });
        for (const r of roster) {
          if (r.isPlayer || r.classId !== 'siege') continue;
          sum += Object.values(r.equipmentBonuses).reduce((x, y) => x + y, 0);
          count += 1;
        }
      }
      return sum / count;
    };
    const siege = avgSiege('siege', true);
    const support = avgSiege('support', true);
    expect(support / siege).toBeGreaterThan(0.9);
    expect(support / siege).toBeLessThan(1.1);
    // follow 50%, ratio 0 -> half of the standard set
    expect(avgSiege('support', false) / support).toBeCloseTo(0.5, 1);
  });

  it('12) result data of a stage win, a lost try and a mission failed', () => {
    const { pilot, adminConfig } = makeCommander('striker', 45, null);
    const fight = (tryNo: number, end: 'win' | 'lose') => {
      S.setState({
        pilot: startAt(pilot, 'dia_nguc', 1, adminConfig, tryNo),
        adminConfig,
        battle: null,
      });
      expect(S.getState().launchRaidStage()?.raid?.maxTry).toBe(3);
      if (end === 'win') S.getState().forceWinBattle();
      else S.getState().retreatBattle();
      return S.getState().battle!.summary!.raid!;
    };
    const range = getRaidNpcGearRange(pilot, 0, adminConfig).range;

    const win = fight(1, 'win');
    expect(win).toMatchObject({
      won: true,
      triesLeft: 3,
      simDataPctBefore: 0,
      simDataPctAfter: 0,
      gearRangeBefore: range,
      gearRangeAfter: range,
      unlockedRaidId: null,
    });
    expect(win.ifPointsRun).toBe(win.ifPointsGained);
    expect(win.ifPointsRun).toBeGreaterThan(0);

    expect(fight(1, 'lose')).toMatchObject({
      won: false,
      missionFailed: false,
      triesLeft: 2,
      simDataPctBefore: 0,
      simDataPctAfter: 5,
      gearRangeAfter: [range[0] + 5, range[1] + 5],
      ifPointsRun: 0,
    });
    expect(fight(3, 'lose')).toMatchObject({
      missionFailed: true,
      runEnded: true,
      triesLeft: 0,
      barBeforePct: 0,
    });
  });

  it('13) balance, mode Dễ: 30 stage-3 battles, level 10, full uncommon set', () => {
    const runs = Array.from({ length: 30 }, (_, i) =>
      simulateBoss('de', CLASSES[i % 4], 10, { rarity: 'uncommon', enchant: 0 }, i + 1)
    );
    const win = (runs.filter((r) => r.won).length / runs.length) * 100;
    const rounds = runs.reduce((a, r) => a + r.rounds, 0) / runs.length;
    expect(win).toBeGreaterThanOrEqual(55);
    expect(win).toBeLessThanOrEqual(98);
    expect(rounds).toBeGreaterThanOrEqual(9);
    expect(rounds).toBeLessThanOrEqual(20);
  }, 240_000);

  it('14) balance, mode Khó: 20 stage-3 battles per commander class, level 35, full rare +3', () => {
    const wins = CLASSES.map((classId, c) => {
      const runs = Array.from({ length: 20 }, (_, i) =>
        simulateBoss('kho', classId, 35, { rarity: 'rare', enchant: 3 }, c * 1000 + i + 1)
      );
      return (runs.filter((r) => r.won).length / runs.length) * 100;
    });
    expect(Math.min(...wins)).toBeGreaterThanOrEqual(45);
    expect(Math.max(...wins) - Math.min(...wins)).toBeLessThanOrEqual(40);
  }, 600_000);
});
