import { describe, expect, it } from 'vitest';
import { getMapNodeById, getMapNodes } from '../../data/maps';
import { getMothershipSkillsForMk, MOTHERSHIP_SKILLS_LIST, SKILLS_LIST } from '../../data/skills';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { getSectorFaction, neighbours } from '../frontline';
import { getBaseSiege } from '../baseSiege';
import {
  applyFleetEventBattleOutcome,
  computeWorldYearNumber,
  DEFAULT_MOTHERSHIP_ROW,
  evaluateMothershipHostDefense,
  findStrongestOwnFrontlineBase,
  formatRomanMk,
  getActiveFleetEventById,
  getActiveMothershipForFaction,
  getFactionMothershipMk,
  getMothershipAuraForSector,
  getMothershipMkSpec,
  getMothershipPassiveMods,
  launchMothershipForFaction,
  relocateMothershipOnHostCaptured,
  resolveMothershipTurnSkills,
  runFleetEventsForDay,
  setFactionMothershipMk,
  shouldMothershipRetreatNow,
} from '../fleetEvents';
import { createInitialBattleState } from '../combatInit';
import { applyDamageToUnit } from '../combatTargeting';
import { BOSS_STUN_RESIST_ID } from '../stunConfig';
import { runStorytellerForDay, getPilotStorytellerState } from '../worldOps';
import type { BaseLifeState, CombatUnit, PilotAccount } from '../../types/game';

function makeSeededRng(seed = 424242): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 100,
    supply: 80,
    security: 60000,
    score: 20,
    fund: 50000,
    garrison: { ready: 14, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeFreshPilot(): {
  pilot: PilotAccount;
  adminConfig: ReturnType<typeof createDefaultAdminConfig>;
} {
  const fresh = createFreshCampaignState('Cmdr', 'striker');
  const nextStates: PilotAccount['baseStates'] = { ...fresh.pilot.baseStates };
  for (const node of getMapNodes()) {
    const prev = nextStates[node.id];
    if (!prev) continue;
    nextStates[node.id] = {
      ...prev,
      life: prev.life ?? makeLife(),
    };
  }
  return {
    pilot: { ...fresh.pilot, baseStates: nextStates },
    adminConfig: createDefaultAdminConfig(),
  };
}

describe('EVENT2-C: Mothership (both factions, MK I-X, aura, retreat, host defence, repair, skills)', () => {
  it('1) enforces MK I-X table, world year >= 3 gate, max 1/faction, both factions same rules, storyteller buy, and strongest frontline host', () => {
    const { pilot, adminConfig } = makeFreshPilot();

    // MK I-X table checks
    const mk1 = getMothershipMkSpec(1, DEFAULT_MOTHERSHIP_ROW);
    const mk2 = getMothershipMkSpec(2, DEFAULT_MOTHERSHIP_ROW);
    const mk10 = getMothershipMkSpec(10, DEFAULT_MOTHERSHIP_ROW);
    expect(mk1.roman).toBe('I');
    expect(mk1.hpMult).toBeCloseTo(30, 3);
    expect(mk1.escortsStart).toBe(30);
    expect(mk1.stunStacks).toBe(12);
    expect(mk1.escapePrizeMult).toBeCloseTo(3, 3);

    expect(mk2.roman).toBe('II');
    expect(mk2.hpMult).toBeCloseTo(36, 3);
    expect(mk2.escortsStart).toBe(36);
    expect(mk2.stunStacks).toBe(14);

    expect(mk10.roman).toBe('X');
    expect(mk10.stunStacks).toBe(30);
    expect(mk10.escapePrizeMult).toBeCloseTo(5, 3);
    expect(formatRomanMk(4)).toBe('IV');

    // Year 1 & Year 2 blocked (daysPerMonth=30 -> year 3 starts at day 720)
    expect(computeWorldYearNumber(0, adminConfig)).toBe(1);
    expect(computeWorldYearNumber(719, adminConfig)).toBe(2);
    expect(computeWorldYearNumber(720, adminConfig)).toBe(3);

    const tooEarly = launchMothershipForFaction(pilot, 'allied', 500, adminConfig);
    expect(tooEarly.ok).toBe(false);
    expect(tooEarly.reason).toBe('world_year_too_early');

    // Make one frontline allied base clearly strongest
    const alliedFront = getMapNodes().filter(
      (n) =>
        getSectorFaction(pilot, n.id) === 'allied' &&
        neighbours(n.id).some((nid) => getSectorFaction(pilot, nid) !== 'allied')
    );
    expect(alliedFront.length).toBeGreaterThan(0);
    const strongestId = alliedFront[0].id;
    const pStrong: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [strongestId]: {
          ...pilot.baseStates[strongestId],
          life: makeLife({ tier: 4, garrison: { ready: 45, damagedUntil: [] } }),
        },
      },
    };
    expect(findStrongestOwnFrontlineBase(pStrong, 'allied')).toBe(strongestId);

    // Launch allied mothership at Year 3 (day 730)
    const launchAllied = launchMothershipForFaction(
      pStrong,
      'allied',
      730,
      adminConfig,
      makeSeededRng(11)
    );
    expect(launchAllied.ok).toBe(true);
    expect(launchAllied.event?.centreSectorId).toBe(strongestId);
    expect(launchAllied.event?.mk).toBe(1);
    expect(launchAllied.event?.pool).toBe(30);
    expect(launchAllied.event?.poolMax).toBe(60);

    // Second allied mothership blocked (max 1 per faction)
    const secondAllied = launchMothershipForFaction(
      launchAllied.pilot,
      'allied',
      731,
      adminConfig
    );
    expect(secondAllied.ok).toBe(false);
    expect(secondAllied.reason).toBe('max_per_faction_reached');

    // Hostile storyteller buys hostile mothership at year 3 with >= 800 points
    const st = getPilotStorytellerState(launchAllied.pilot);
    const pReadySt: PilotAccount = {
      ...launchAllied.pilot,
      storyteller: {
        ...st,
        byFaction: {
          ...st.byFaction,
          hostile: {
            ...st.byFaction.hostile,
            points: 900,
            quietUntilDay: 0,
          },
        },
      },
    };
    const stDay = runStorytellerForDay(pReadySt, 731, adminConfig, makeSeededRng(22));
    const hostileMs = getActiveMothershipForFaction(stDay.pilot, 'hostile');
    expect(hostileMs).toBeDefined();
    expect(hostileMs?.faction).toBe('hostile');
    expect(hostileMs?.mk).toBe(1);
    // Cost 800 deducted
    const stAfter = getPilotStorytellerState(stDay.pilot);
    expect(stAfter.byFaction.hostile.points).toBeLessThan(900);
  });

  it('2) applies aura (+2 GEAR, +10% dmg within 2 hops), disables aura on kill, reduces faction base siege shield -20%, and bumps MK +1..2', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const launched = launchMothershipForFaction(
      pilot,
      'hostile',
      740,
      adminConfig,
      makeSeededRng(33)
    );
    expect(launched.ok).toBe(true);
    const ev = launched.event!;

    // Aura active for hostile side ('enemy') within areaIds, inactive for allied side ('ally')
    const auraHostile = getMothershipAuraForSector(launched.pilot, ev.centreSectorId, 'enemy', adminConfig);
    expect(auraHostile.active).toBe(true);
    expect(auraHostile.extraGear).toBe(2);
    expect(auraHostile.dmgPct).toBe(10);

    const auraAllied = getMothershipAuraForSector(launched.pilot, ev.centreSectorId, 'ally', adminConfig);
    expect(auraAllied.active).toBe(false);
    expect(auraAllied.extraGear).toBe(0);

    // Record hostile host base siege shield before kill
    const hostNode = getMapNodeById(ev.centreSectorId);
    const shieldBefore = getBaseSiege(
      launched.pilot.baseStates?.[ev.centreSectorId],
      hostNode?.baseType ?? 'outpost',
      adminConfig.baseSiege,
      adminConfig.baseLife,
      adminConfig.baseTypes,
      hostNode?.baseTypeVariant
    ).shield;
    expect(shieldBefore).toBeGreaterThan(0);

    // Kill the mothership
    const killed = applyFleetEventBattleOutcome(
      launched.pilot,
      ev.id,
      {
        won: true,
        enemyKilled: 10,
        allyDestroyed: 1,
        leaderKilled: true,
        leaderHpPctAfter: 0,
        leaderShieldPctAfter: 0,
        rng: () => 0.1, // bump +1
      },
      742,
      adminConfig
    );
    expect(killed.eventEnded).toBe(true);
    expect(killed.rewardMult).toBe(10);

    // Aura off after death
    const auraAfter = getMothershipAuraForSector(killed.pilot, ev.centreSectorId, 'enemy', adminConfig);
    expect(auraAfter.active).toBe(false);

    // Hostile bases in area lost 20% siege shield
    const shieldAfter = getBaseSiege(
      killed.pilot.baseStates?.[ev.centreSectorId],
      hostNode?.baseType ?? 'outpost',
      adminConfig.baseSiege,
      adminConfig.baseLife,
      adminConfig.baseTypes,
      hostNode?.baseTypeVariant
    ).shield;
    expect(shieldAfter).toBeLessThan(shieldBefore);

    // Next hostile MK bumped +1..2 (was 1 -> 2 with rng=0.1)
    expect(getFactionMothershipMk(killed.pilot, 'hostile')).toBe(2);
  });

  it('3) builds tau_me battle with rear-row mothership, HP/shield carry-over, stun stacks 10+2*MK, retreat when escorts die with pool > 0, fight to death at pool 0', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const pMk3 = setFactionMothershipMk(pilot, 'hostile', 3);
    const launched = launchMothershipForFaction(
      pMk3,
      'hostile',
      750,
      adminConfig,
      makeSeededRng(44)
    );
    expect(launched.ok).toBe(true);
    const ev = launched.event!;
    // Simulate damaged mothership carried over (62% HP, 40% shield)
    const damagedPilot: PilotAccount = {
      ...launched.pilot,
      fleetEvents: {
        ...launched.pilot.fleetEvents!,
        active: launched.pilot.fleetEvents!.active.map((item) =>
          item.id === ev.id
            ? { ...item, leaderHpPct: 62, leaderShieldPct: 40 }
            : item
        ),
      },
    };

    const battle = createInitialBattleState(
      damagedPilot,
      ev.centreSectorId,
      makeSeededRng(55),
      null,
      adminConfig,
      'mission',
      ev.finalMissionId ?? null,
      10,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { eventId: ev.id, includeLeader: true, enemySizeOverride: 10 }
    );

    const msUnit = battle.units.find((u) => u.side === 'enemy' && u.isMothership);
    expect(msUnit).toBeDefined();
    expect(msUnit?.row).toBe('back');
    expect(msUnit?.pinnedRearRow).toBe(true);
    expect(msUnit?.mothershipMk).toBe(3);
    expect(Math.round((msUnit!.hp / msUnit!.derived.maxHp) * 100)).toBe(62);
    expect(Math.round((msUnit!.shield / msUnit!.derived.maxShield) * 100)).toBe(40);
    // MK 3 -> stun stacks 10 + 2*3 = 16
    const stunResist = msUnit?.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_ID);
    expect(stunResist?.stacks).toBe(16);

    const escorts = battle.units.filter((u) => u.side === 'enemy' && u.isMothershipEscort);
    // enemySizeOverride=10 -> 1 Mothership + 9 escorts = 10 total enemies
    expect(escorts.length).toBe(9);
    // Escorts fill front row first
    expect(escorts.some((u) => u.row === 'front')).toBe(true);

    // Alive escorts -> does NOT retreat
    expect(shouldMothershipRetreatNow(battle.units, 20)).toBe(false);

    // Kill all escorts in battle while pool > 0 -> retreats!
    const allEscortsDead = battle.units.map((u) =>
      u.isMothershipEscort ? { ...u, hp: 0, alive: false } : u
    );
    expect(shouldMothershipRetreatNow(allEscortsDead, 15)).toBe(true);
    // With pool === 0 -> fights to the end (does NOT retreat)
    expect(shouldMothershipRetreatNow(allEscortsDead, 0)).toBe(false);

    // Retreat outcome: pool loses floor(killed * 50%) then gains +3 (retreatBonus)
    const poolBefore = getActiveFleetEventById(damagedPilot, ev.id)!.pool;
    const retreatRes = applyFleetEventBattleOutcome(
      damagedPilot,
      ev.id,
      {
        won: true,
        enemyKilled: 10,
        allyDestroyed: 2,
        leaderHpPctAfter: 55,
        leaderShieldPctAfter: 20,
        leaderKilled: false,
        retreated: true,
      },
      751,
      adminConfig
    );
    expect(retreatRes.eventEnded).toBe(false);
    expect(retreatRes.updatedEvent?.pool).toBe(poolBefore - 5 + 3);
    expect(retreatRes.updatedEvent?.leaderHpPct).toBe(55);
  });

  it('4) enforces host base defence (escorts 100%, mothership 30% / 100% when siege HP <= 30%) and relocates with -20% pool when host is captured', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const launched = launchMothershipForFaction(
      pilot,
      'hostile',
      760,
      adminConfig,
      makeSeededRng(66)
    );
    expect(launched.ok).toBe(true);
    const ev = launched.event!;

    // Normal siege HP (100%): escorts 100%, mothership 30%
    const defLowRng = evaluateMothershipHostDefense(
      launched.pilot,
      ev.centreSectorId,
      adminConfig,
      () => 0.1
    );
    expect(defLowRng).not.toBeNull();
    expect(defLowRng!.escortsToJoin).toBeGreaterThan(0);
    expect(defLowRng!.mothershipJoins).toBe(true);

    const defHighRng = evaluateMothershipHostDefense(
      launched.pilot,
      ev.centreSectorId,
      adminConfig,
      () => 0.9
    );
    expect(defHighRng).not.toBeNull();
    expect(defHighRng!.escortsToJoin).toBeGreaterThan(0);
    expect(defHighRng!.mothershipJoins).toBe(false);

    // Siege HP <= 30%: mothership joins 100% even at rng = 0.99
    const hostNode4 = getMapNodeById(ev.centreSectorId);
    const siege = getBaseSiege(
      launched.pilot.baseStates?.[ev.centreSectorId],
      hostNode4?.baseType ?? 'outpost',
      adminConfig.baseSiege,
      adminConfig.baseLife,
      adminConfig.baseTypes,
      hostNode4?.baseTypeVariant
    );
    const pLowSiege: PilotAccount = {
      ...launched.pilot,
      baseStates: {
        ...launched.pilot.baseStates,
        [ev.centreSectorId]: {
          ...launched.pilot.baseStates[ev.centreSectorId],
          siegeHp: Math.floor(siege.maxHp * 0.25),
          siegeMaxSnapshot: { hp: siege.maxHp, shield: siege.maxShield },
        },
      },
    };
    const defDesperate = evaluateMothershipHostDefense(
      pLowSiege,
      ev.centreSectorId,
      adminConfig,
      () => 0.99
    );
    expect(defDesperate).not.toBeNull();
    expect(defDesperate!.escortsToJoin).toBeGreaterThan(0);
    expect(defDesperate!.mothershipJoins).toBe(true);

    // Host captured -> relocates to nearest own frontline base, pool -20%
    const prevPool = ev.pool;
    const reloc = relocateMothershipOnHostCaptured(
      launched.pilot,
      ev.centreSectorId,
      'hostile',
      762,
      adminConfig
    );
    expect(reloc.relocated).toBe(true);
    expect(reloc.newHostId).toBeDefined();
    expect(reloc.newHostId).not.toBe(ev.centreSectorId);
    const movedEv = getActiveFleetEventById(reloc.pilot, ev.id)!;
    expect(movedEv.centreSectorId).toBe(reloc.newHostId);
    expect(movedEv.pool).toBe(Math.floor(prevPool * 0.8));
  });

  it('5) repairs daily (+1% HP, +3% shield; 10% rate within 2 days of battle), grows +1 per 3 days, and escape grants scaled reward + decrements MK -1', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const pMk5 = setFactionMothershipMk(pilot, 'allied', 5);
    const launched = launchMothershipForFaction(
      pMk5,
      'allied',
      800,
      adminConfig,
      makeSeededRng(77)
    );
    expect(launched.ok).toBe(true);
    const ev = launched.event!;

    // Set damaged state and recent battle on day 800
    const pDamaged: PilotAccount = {
      ...launched.pilot,
      fleetEvents: {
        ...launched.pilot.fleetEvents!,
        active: launched.pilot.fleetEvents!.active.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                leaderHpPct: 50,
                leaderShieldPct: 50,
                lastBattleDay: 800,
                lastGrowthDay: 800,
                pool: 20,
              }
            : item
        ),
      },
    };

    // Day 801 (within 2 days of battle): repair at 10% rate -> +0.1% HP, +0.3% shield
    const day801 = runFleetEventsForDay(pDamaged, 801, adminConfig, () => 0.99);
    const ev801 = getActiveFleetEventById(day801.pilot, ev.id)!;
    expect(ev801.leaderHpPct).toBeCloseTo(50.1, 2);
    expect(ev801.leaderShieldPct).toBeCloseTo(50.3, 2);

    // Day 803 (3 days after battle & lastGrowthDay): full repair (+1% HP, +3% shield) & growth +1
    const day803 = runFleetEventsForDay(day801.pilot, 803, adminConfig, () => 0.99);
    const ev803 = getActiveFleetEventById(day803.pilot, ev.id)!;
    expect(ev803.leaderHpPct).toBeCloseTo(51.1, 2);
    expect(ev803.leaderShieldPct).toBeCloseTo(53.3, 2);
    expect(ev803.pool).toBe(21);

    // Escape at endDay: holder reward x (3 + (5-1)/9 * 2), MK 5 -> 4
    const creditsBefore = day803.pilot.credits;
    const escaped = runFleetEventsForDay(day803.pilot, ev.endDay, adminConfig, () => 0.99);
    expect(getActiveFleetEventById(escaped.pilot, ev.id)).toBeNull();
    expect(getFactionMothershipMk(escaped.pilot, 'allied')).toBe(4);
    expect(escaped.pilot.credits).toBeGreaterThan(creditsBefore);
  });

  it('6) loads 10 mothership skills from skills.json (separate from player skills) and executes MK I..X passive & active effects', () => {
    expect(MOTHERSHIP_SKILLS_LIST.length).toBe(10);
    expect(MOTHERSHIP_SKILLS_LIST.every((s) => s.owner === 'mothership')).toBe(true);
    // Player skill list stays clean (no mothership skills leaked into pilot trees)
    expect(SKILLS_LIST.some((s) => s.owner === 'mothership')).toBe(false);
    expect(getMothershipSkillsForMk(4).map((s) => s.id)).toEqual([
      'ms_mk1',
      'ms_mk2',
      'ms_mk3',
      'ms_mk4',
    ]);
    expect(getMothershipSkillsForMk(10).length).toBe(10);

    // Passive modifiers check for MK 10
    const mods10 = getMothershipPassiveMods(10);
    expect(mods10.escortDmgTakenMult).toBe(0.9); // MK I
    expect(mods10.escortHitBonusPct).toBe(10); // MK II
    expect(mods10.escortCritBonus).toBe(0.1); // MK II
    expect(mods10.mothershipShieldMult).toBe(1.3); // MK V
    expect(mods10.enemyHitDeltaPct).toBe(-10); // MK VII
    expect(mods10.escortLevelBonus).toBe(2); // MK IX

    // Test MK I live damage reduction (-10%) in applyDamageToUnit
    const { pilot, adminConfig } = makeFreshPilot();
    const pMk10 = setFactionMothershipMk(pilot, 'hostile', 10);
    const launched = launchMothershipForFaction(
      pMk10,
      'hostile',
      850,
      adminConfig,
      makeSeededRng(88)
    );
    const ev = launched.event!;
    const battle = createInitialBattleState(
      launched.pilot,
      ev.centreSectorId,
      makeSeededRng(99),
      null,
      adminConfig,
      'mission',
      ev.finalMissionId ?? null,
      10,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { eventId: ev.id, includeLeader: true, enemySizeOverride: 4 }
    );

    const ms = battle.units.find((u) => u.isMothership)!;
    const escort = battle.units.find((u) => u.isMothershipEscort)!;
    const ally = battle.units.find((u) => u.side === 'ally')!;
    expect(ms.mothershipSkillIds?.length).toBe(10);

    const cleanEscort: CombatUnit = {
      ...escort,
      statuses: [],
      isDefending: false,
      derived: { ...escort.derived, dodgeChance: 0 },
    };
    const sureAlly: CombatUnit = {
      ...ally,
      statuses: [],
      accuracyPct: 100,
    };
    const dmgWithMs = applyDamageToUnit(battle.units, sureAlly, cleanEscort, 200, {
      round: 1,
      actionMeta: { skillId: 'basic', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      adminConfig,
      rng: () => 0.99,
    }).damageDealt;

    const unitsNoMs: CombatUnit[] = battle.units.map((u) =>
      u.id === ms.id ? { ...u, hp: 0, alive: false } : u
    );
    const dmgWithoutMs = applyDamageToUnit(unitsNoMs, sureAlly, cleanEscort, 200, {
      round: 1,
      actionMeta: { skillId: 'basic', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      adminConfig,
      rng: () => 0.99,
    }).damageDealt;
    expect(dmgWithMs).toBeGreaterThan(0);
    expect(dmgWithMs).toBeLessThan(dmgWithoutMs);

    // Active skills: MK VI (heal once <30%), MK IV (summon 2 escorts CD 4), MK X (1 ult), MK VIII (AoE /4t), MK III (heavy /3t)
    const lowHpUnits = battle.units.map((u) =>
      u.id === ms.id ? { ...u, hp: Math.floor(u.derived.maxHp * 0.2) } : u
    );
    const t1 = resolveMothershipTurnSkills({
      units: lowHpUnits,
      mothershipId: ms.id,
      fleetEventPoolRemaining: 10,
    });
    expect(t1.triggeredSkills).toContain('ms_mk6');
    expect(t1.healedAmount).toBeGreaterThan(0);
    expect(t1.triggeredSkills).toContain('ms_mk4');
    expect(t1.summonedCount).toBe(2);
    expect(t1.fleetEventPoolRemaining).toBe(8);
    expect(t1.triggeredSkills).toContain('ms_mk10');

    // Turn 2: MK VI & MK X already used, MK IV on cooldown
    const t2 = resolveMothershipTurnSkills({
      units: t1.units,
      mothershipId: ms.id,
      fleetEventPoolRemaining: t1.fleetEventPoolRemaining,
    });
    expect(t2.triggeredSkills).not.toContain('ms_mk6');
    expect(t2.triggeredSkills).not.toContain('ms_mk4');
    expect(t2.triggeredSkills).not.toContain('ms_mk10');

    // Turn 3: MK III heavy shot fires
    const t3 = resolveMothershipTurnSkills({
      units: t2.units,
      mothershipId: ms.id,
      fleetEventPoolRemaining: t2.fleetEventPoolRemaining,
    });
    expect(t3.triggeredSkills).toContain('ms_mk3');

    // Turn 4: MK VIII area attack fires
    const t4 = resolveMothershipTurnSkills({
      units: t3.units,
      mothershipId: ms.id,
      fleetEventPoolRemaining: t3.fleetEventPoolRemaining,
    });
    expect(t4.triggeredSkills).toContain('ms_mk8');
  });
});
