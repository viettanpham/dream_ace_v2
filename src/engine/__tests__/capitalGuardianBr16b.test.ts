import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseRuntimeState,
  CombatUnit,
  PilotAccount,
} from '../../types/game';
import { formatCombatLogMessage, translate } from '../../i18n';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import { getBaseSiege } from '../baseSiege';
import { createInitialBattleState, resolveUnitAction } from '../combat';
import { buildCombatUnit } from '../combatStats';
import { calculateDerivedStats } from '../stats';
import { applyDamageToUnit } from '../combatTargeting';
import {
  applyPostBattleCapitalGuardianState,
  computeGuardianPerTargetPower,
  DEFAULT_CAPITAL_GUARDIAN_CONFIG,
  getCapitalGuardianIntelVisibility,
  getGuardianFrenzyAtkPct,
  getGuardianOverlordBonuses,
  getHighestCreditVoucherId,
  getHighestExpBuffCardId,
  grantGuardianReward,
  syncGuardianOverlordModes,
  tickCapitalGuardiansForMonth,
} from '../capitalGuardian';
import { advanceCampaignMonth } from '../mapWorld';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { getGearPassiveBonuses } from '../skills';

function getCapitals() {
  const nodes = getMapNodes();
  const capitals = nodes.filter((n) => n.baseType === 'capital');
  const alliedCapital =
    capitals.find((n) => n.initialFaction === 'allied') ?? capitals[0];
  const hostileCapital =
    capitals.find((n) => n.initialFaction === 'hostile') ??
    capitals.find((n) => n.id !== alliedCapital?.id) ??
    capitals[1];
  return { alliedCapital, hostileCapital };
}

function makeCapitalPilot(
  sectorId: string,
  faction: 'allied' | 'hostile',
  avgPct: number,
  playerLevel = 25
): { pilot: PilotAccount; admin: AdminConfig } {
  const fresh = createFreshCampaignState('CmdrGuardian', 'striker');
  const admin = createDefaultAdminConfig();
  admin.maxUnitsPerSide = 50;
  if (admin.forceCommit) {
    admin.forceCommit.switchOn = true;
  }
  const activeId = fresh.pilot.activeGearId;
  const pilot: PilotAccount = {
    ...fresh.pilot,
    credits: 0,
    warPoints: 0,
    buffCards: {},
    vouchers: {},
    consumables: [],
    worldNews: [],
    squadFormation: fresh.pilot.squadFormation?.filter((u) => u.isPlayer) ?? [],
    gears: {
      ...fresh.pilot.gears,
      [activeId]: {
        ...fresh.pilot.gears[activeId],
        level: playerLevel,
      },
    },
  };

  const node = getMapNodes().find((n) => n.id === sectorId)!;
  const existingBase = pilot.baseStates?.[sectorId];
  const fullSiege = getBaseSiege(
    existingBase,
    node.baseType,
    admin.baseSiege,
    admin.baseLife,
    admin.baseTypes,
    node.baseTypeVariant
  );
  const ratio = Math.max(0, Math.min(1, avgPct / 100));
  const nextBase: BaseRuntimeState = {
    ...(existingBase ?? {
      faction,
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    }),
    faction,
    status: 'operational',
    siegeHp: Math.round(fullSiege.maxHp * ratio),
    siegeShield: Math.round(fullSiege.maxShield * ratio),
    siegeMaxSnapshot: { hp: fullSiege.maxHp, shield: fullSiege.maxShield },
  };
  pilot.baseStates = {
    ...pilot.baseStates,
    [sectorId]: nextBase,
  };
  return { pilot, admin };
}

describe('BR-16b Capital Guardian ("[Thủ hộ <tên quốc gia>]")', () => {
  it('(a) spawns at 25% with top level + 8..18 (exempt from cap), HP x2 / Shield x3; stays at 40% once present; withdraws at 55%', () => {
    const { hostileCapital } = getCapitals();
    // Set player near cap so non-guardian enemy levels hit enemy cap, verifying guardian is exempt
    const { pilot, admin } = makeCapitalPilot(hostileCapital.id, 'hostile', 25, 48);
    if (admin.enemyLevel) {
      admin.enemyLevel.enemyLevelCapOverMax = 2;
      admin.enemyLevel.capOverAnchor = 2;
    }

    const b25 = createInitialBattleState(
      pilot,
      hostileCapital.id,
      () => 0.5,
      undefined,
      admin,
      'assault'
    );
    const guardian = b25.units.find((u) => u.isGuardian);
    expect(guardian).toBeDefined();
    expect(b25.guardianPresent).toBe(true);
    expect(guardian!.side).toBe('enemy');
    expect(guardian!.name.startsWith('[Thủ hộ ')).toBe(true);
    expect(guardian!.displayClassLabel).toBe('Mẫu hạm');

    const nonGuardians = b25.units.filter((u) => !u.isGuardian);
    const topFieldLevel = Math.max(...nonGuardians.map((u) => u.level));
    expect(guardian!.level).toBeGreaterThanOrEqual(topFieldLevel + 8);
    expect(guardian!.level).toBeLessThanOrEqual(topFieldLevel + 18);
    // Exempt from BR-2 enemy level cap (which would cap enemies at 48 + 2 = 50)
    expect(guardian!.level).toBeGreaterThan(50);

    // Built on siege class stats: HP x2, Shield x3, ATK x1.25
    const zeroPassives = getGearPassiveBonuses(
      {
        classId: 'siege',
        level: guardian!.level,
        skillLevels: {},
        equippedPassives: [],
      },
      admin
    );
    const baselineSiege = calculateDerivedStats(
      'siege',
      guardian!.level,
      guardian!.stats,
      undefined,
      zeroPassives,
      admin
    );
    expect(guardian!.derived.maxHp).toBe(Math.round(baselineSiege.maxHp * 2));
    expect(guardian!.derived.maxShield).toBe(Math.round(baselineSiege.maxShield * 3));
    expect(guardian!.derived.attackPower).toBe(
      Math.round(baselineSiege.attackPower * 1.25)
    );

    // Persist guardian as present -> raise capital to 40% -> still stays
    const afterBattle = applyPostBattleCapitalGuardianState(pilot, b25, admin).pilot;
    expect(afterBattle.capitalGuardians?.[hostileCapital.id]?.present).toBe(true);

    const { pilot: pilot40Base } = makeCapitalPilot(hostileCapital.id, 'hostile', 40, 48);
    const pilot40: PilotAccount = {
      ...pilot40Base,
      capitalGuardians: afterBattle.capitalGuardians,
    };
    const b40 = createInitialBattleState(
      pilot40,
      hostileCapital.id,
      () => 0.5,
      undefined,
      admin,
      'assault'
    );
    expect(b40.units.some((u) => u.isGuardian)).toBe(true);
    expect(b40.guardianPresent).toBe(true);

    // Raise capital to 55% -> withdraws (no spawn)
    const { pilot: pilot55Base } = makeCapitalPilot(hostileCapital.id, 'hostile', 55, 48);
    const pilot55: PilotAccount = {
      ...pilot55Base,
      capitalGuardians: afterBattle.capitalGuardians,
    };
    const b55 = createInitialBattleState(
      pilot55,
      hostileCapital.id,
      () => 0.5,
      undefined,
      admin,
      'assault'
    );
    expect(b55.units.some((u) => u.isGuardian)).toBe(false);
    expect(b55.guardianPresent).toBeFalsy();
  });

  it('(b) Đa mục tiêu: attack 1 hits 1 target, attack 12 hits 12 living enemies with each >= 10% of total power', () => {
    const admin = createDefaultAdminConfig();
    const baseGuardian = buildCombatUnit({
      id: 'guard_multi',
      name: '[Thủ hộ Test]',
      callsign: 'MẪU HẠM',
      side: 'enemy',
      row: 'front',
      formationCol: 0,
      isPlayer: false,
      classId: 'siege',
      level: 30,
      allocatedPoints: { attack: 40, defense: 20, fuel: 20, spirit: 10, shield: 20, evasion: 10 },
      equippedSkillIds: [],
      adminConfig: admin,
    });
    const guardian: CombatUnit = {
      ...baseGuardian,
      isGuardian: true,
      displayClassLabel: 'Mẫu hạm',
      guardianAttackCount: 0,
      guardianOverlordMode: null,
    };

    const makeTargets = (count: number): CombatUnit[] =>
      Array.from({ length: count }, (_, idx) => {
        const u = buildCombatUnit({
          id: `ally_t_${idx + 1}`,
          name: `Target-${idx + 1}`,
          callsign: `T-${idx + 1}`,
          side: 'ally',
          row: 'front',
          formationCol: idx,
          isPlayer: idx === 0,
          classId: 'striker',
          level: 10,
          allocatedPoints: { attack: 10, defense: 5, fuel: 10, spirit: 5, shield: 5, evasion: 5 },
          adminConfig: admin,
        });
        return {
          ...u,
          derived: { ...u.derived, maxHp: 100000, maxShield: 0, dodgeChance: 0 },
          hp: 100000,
          shield: 0,
        };
      });

    // Attack #1 -> hits 1 target
    const units1 = [guardian, ...makeTargets(15)];
    const res1 = resolveUnitAction(units1, guardian.id, 'attack', 'ally_t_1', 1, admin, () => 0.5);
    const damagedAfter1 = res1.updatedUnits.filter(
      (u) => u.side === 'ally' && u.hp < 100000
    );
    expect(damagedAfter1.length).toBe(1);
    expect(res1.updatedUnits.find((u) => u.id === guardian.id)?.guardianAttackCount).toBe(1);

    // Attack #12 -> hits 12 distinct targets, each receiving >= 10% of total power
    const guardian11: CombatUnit = { ...guardian, guardianAttackCount: 11 };
    const units12 = [guardian11, ...makeTargets(15)];
    const res12 = resolveUnitAction(units12, guardian11.id, 'attack', 'ally_t_1', 1, admin, () => 0.5);
    const damagedAfter12 = res12.updatedUnits.filter(
      (u) => u.side === 'ally' && u.hp < 100000
    );
    expect(damagedAfter12.length).toBe(12);
    expect(res12.updatedUnits.find((u) => u.id === guardian.id)?.guardianAttackCount).toBe(12);

    const totalPower = 10000;
    const perTarget12 = computeGuardianPerTargetPower(
      totalPower,
      12,
      DEFAULT_CAPITAL_GUARDIAN_CONFIG
    );
    expect(perTarget12).toBeGreaterThanOrEqual(totalPower * 0.1);
    expect(
      computeGuardianPerTargetPower(totalPower, 30, DEFAULT_CAPITAL_GUARDIAN_CONFIG) * 30
    ).toBeCloseTo(totalPower * 3, 5);
  });

  it('(c) Cuồng bạo (+50% r10, +60% r15, +140% cap r55) and OVER LORD transitions SILVER -> GOLDEN -> GOD as HP falls', () => {
    const cfg = DEFAULT_CAPITAL_GUARDIAN_CONFIG;
    expect(getGuardianFrenzyAtkPct(9, cfg)).toBe(0);
    expect(getGuardianFrenzyAtkPct(10, cfg)).toBe(50);
    expect(getGuardianFrenzyAtkPct(15, cfg)).toBe(60);
    expect(getGuardianFrenzyAtkPct(55, cfg)).toBe(140);
    expect(getGuardianFrenzyAtkPct(80, cfg)).toBe(140);

    const admin = createDefaultAdminConfig();
    const attacker = buildCombatUnit({
      id: 'attacker_c',
      name: 'Commander',
      callsign: 'CMDR',
      side: 'ally',
      row: 'front',
      formationCol: 0,
      isPlayer: true,
      classId: 'striker',
      level: 30,
      allocatedPoints: { attack: 50, defense: 10, fuel: 10, spirit: 10, shield: 10, evasion: 10 },
      adminConfig: admin,
    });
    const baseGuard = buildCombatUnit({
      id: 'guard_ov',
      name: '[Thủ hộ Overlord]',
      callsign: 'MẪU HẠM',
      side: 'enemy',
      row: 'front',
      formationCol: 0,
      isPlayer: false,
      classId: 'siege',
      level: 30,
      allocatedPoints: { attack: 10, defense: 10, fuel: 10, spirit: 10, shield: 10, evasion: 10 },
      adminConfig: admin,
    });
    let guard: CombatUnit = {
      ...baseGuard,
      derived: { ...baseGuard.derived, maxHp: 10000, maxShield: 0, dodgeChance: 0, defenseRating: 0 },
      hp: 6000, // 60% -> no mode yet
      shield: 0,
      isGuardian: true,
      guardianOverlordMode: null,
    };
    expect(getGuardianOverlordBonuses(guard, cfg).mode).toBeNull();

    // Damage drops HP from 6000 to ~4000 (40% < 50%) -> SILVER MODE
    const hit1 = applyDamageToUnit([attacker, guard], attacker, guard, 2000, {
      round: 2,
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      ignoreDef: true,
      adminConfig: admin,
      rng: () => 0.99, // avoid crit/dodge
    });
    guard = hit1.targetAfter;
    expect(guard.guardianOverlordMode).toBe('silver');
    const silverLog = hit1.logs.find((l) => l.templateKey === 'log.guardianOverlordMode');
    expect(silverLog).toBeDefined();
    expect(formatCombatLogMessage('vi', silverLog!)).toContain('SILVER MODE');
    expect(getGuardianOverlordBonuses(guard, cfg)).toMatchObject({
      mode: 'silver',
      atkPct: 50,
      evaPct: 5,
    });

    // Drop HP below 30% -> GOLDEN MODE
    const hit2 = applyDamageToUnit([attacker, guard], attacker, guard, 1500, {
      round: 3,
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      ignoreDef: true,
      adminConfig: admin,
      rng: () => 0.99,
    });
    guard = hit2.targetAfter;
    expect(guard.guardianOverlordMode).toBe('golden');
    expect(getGuardianOverlordBonuses(guard, cfg)).toMatchObject({
      mode: 'golden',
      atkPct: 100,
      evaPct: 10,
      defPct: 10,
    });

    // Drop HP below 10% -> GOD MODE
    const hit3 = applyDamageToUnit([attacker, guard], attacker, guard, 1800, {
      round: 4,
      actionMeta: { skillId: '', hitIndex: 1, totalHits: 1 },
      tag: 'ATTACK',
      ignoreDef: true,
      adminConfig: admin,
      rng: () => 0.99,
    });
    guard = hit3.targetAfter;
    expect(guard.guardianOverlordMode).toBe('god');
    expect(getGuardianOverlordBonuses(guard, cfg)).toMatchObject({
      mode: 'god',
      atkPct: 200,
      evaPct: 15,
      defPct: 20,
      critPct: 15,
      critDmgPct: 100,
    });

    // Healed back above 50% at round start -> resets mode to null
    const healed = syncGuardianOverlordModes([{ ...guard, hp: 6500 }], 5, admin);
    expect(healed.units[0].guardianOverlordMode).toBeNull();
  });

  it('(d) HP/shield persist into next battle, +10%/month repair; destroyed -> 60-month TOP SECRET rebuild, zero rebuild news, enemy view never sees it', () => {
    const { alliedCapital } = getCapitals();
    const { pilot, admin } = makeCapitalPilot(alliedCapital.id, 'allied', 25, 25);

    const b1 = createInitialBattleState(
      pilot,
      alliedCapital.id,
      () => 0.5,
      undefined,
      admin,
      'defend'
    );
    const g1 = b1.units.find((u) => u.isGuardian)!;
    expect(g1).toBeDefined();
    expect(g1.side).toBe('ally');

    const damagedHp = Math.round(g1.derived.maxHp * 0.5);
    const damagedShield = Math.round(g1.derived.maxShield * 0.4);
    const b1After = {
      ...b1,
      units: b1.units.map((u) =>
        u.id === g1.id ? { ...u, hp: damagedHp, shield: damagedShield } : u
      ),
    };
    const persisted = applyPostBattleCapitalGuardianState(pilot, b1After, admin).pilot;
    expect(persisted.capitalGuardians?.[alliedCapital.id]?.hp).toBe(damagedHp);
    expect(persisted.capitalGuardians?.[alliedCapital.id]?.shield).toBe(damagedShield);

    // Next battle starts with persisted HP/shield
    const b2 = createInitialBattleState(
      persisted,
      alliedCapital.id,
      () => 0.5,
      undefined,
      admin,
      'defend'
    );
    const g2 = b2.units.find((u) => u.isGuardian)!;
    expect(g2.hp).toBe(damagedHp);
    expect(g2.shield).toBe(damagedShield);

    // Advance 1 world month -> +10% of maxHp & maxShield
    const afterMonth = advanceCampaignMonth(
      persisted,
      10,
      admin.baseSiege,
      admin.monthlyEconomy,
      () => 0.5,
      admin.baseLife,
      admin.nation,
      admin.worldTime,
      admin.baseBuffs,
      admin.baseCapture,
      admin.baseTypes,
      admin.nationBuffs,
      admin.capitalGuardian
    ).pilot;
    const repaired = afterMonth.capitalGuardians?.[alliedCapital.id]!;
    expect(repaired.hp).toBe(Math.round(damagedHp + g1.derived.maxHp * 0.1));
    expect(repaired.shield).toBe(Math.round(damagedShield + g1.derived.maxShield * 0.1));

    // Destroyed own guardian -> 60 months rebuild, TOP SECRET (zero news), enemy NEVER sees it
    const bDestroyed = {
      ...b1,
      units: b1.units.map((u) =>
        u.id === g1.id ? { ...u, hp: 0, shield: 0, alive: false } : u
      ),
    };
    const newsBefore = persisted.worldNews?.length ?? 0;
    const afterDestroyedRes = applyPostBattleCapitalGuardianState(
      persisted,
      bDestroyed,
      admin
    );
    const afterDestroyed = afterDestroyedRes.pilot;
    const rebuildState = afterDestroyed.capitalGuardians?.[alliedCapital.id]!;
    const currentMonth = Math.max(1, Math.floor(persisted.campaignMonth || 1));
    expect(rebuildState.rebuildUntilMonth).toBe(currentMonth + 60);
    expect(rebuildState.present).toBe(false);
    expect(afterDestroyedRes.newsEntry).toBeNull();
    expect(afterDestroyed.worldNews?.length ?? 0).toBe(newsBefore);

    // While rebuilding, does not spawn
    const bWhileRebuilding = createInitialBattleState(
      afterDestroyed,
      alliedCapital.id,
      () => 0.5,
      undefined,
      admin,
      'defend'
    );
    expect(bWhileRebuilding.units.some((u) => u.isGuardian)).toBe(false);

    // Enemy view NEVER shows guardian/rebuild even if showAdditionalInfo is on
    const adminInfoOn: AdminConfig = {
      ...admin,
      ui: { ...(admin.ui ?? {}), showAdditionalInfo: true },
    };
    const enemyView = getCapitalGuardianIntelVisibility(
      afterDestroyed,
      alliedCapital.id,
      'enemy',
      adminInfoOn
    );
    expect(enemyView.visible).toBe(false);
    expect(enemyView.rebuildingLabel).toBeNull();

    // Own side sees "Đang đóng mới" ONLY when showAdditionalInfo is on
    const ownViewOff = getCapitalGuardianIntelVisibility(
      afterDestroyed,
      alliedCapital.id,
      'ally',
      { ...admin, ui: { ...(admin.ui ?? {}), showAdditionalInfo: false } }
    );
    expect(ownViewOff.rebuildingLabel).toBeNull();
    const ownViewOn = getCapitalGuardianIntelVisibility(
      afterDestroyed,
      alliedCapital.id,
      'ally',
      adminInfoOn
    );
    expect(ownViewOn.rebuildingLabel).toBe('Đang đóng mới');

    // Completing 60 months finishes rebuild silently (no news)
    const afterRebuildDone = tickCapitalGuardiansForMonth(
      afterDestroyed,
      currentMonth + 60,
      admin
    );
    expect(afterRebuildDone.capitalGuardians?.[alliedCapital.id]?.rebuildUntilMonth).toBeUndefined();
    expect(afterRebuildDone.worldNews?.length ?? 0).toBe(newsBefore);
  });

  it('(e) killing enemy Thủ hộ grants CR/WP/EXP+Credit cards/skill rolls scaled by finalMultiple (2.0 doubles), skips missing items with one log line, and emits one public news line', () => {
    const { hostileCapital } = getCapitals();
    const { pilot, admin } = makeCapitalPilot(hostileCapital.id, 'hostile', 25, 25);
    const battle = createInitialBattleState(
      pilot,
      hostileCapital.id,
      () => 0.5,
      undefined,
      admin,
      'assault'
    );
    const enemyGuard = battle.units.find((u) => u.isGuardian && u.side === 'enemy')!;
    expect(enemyGuard).toBeDefined();

    // Kill the enemy guardian (rng = 0.1 ensures skill rolls hit 50% chance)
    const killedBattle = {
      ...battle,
      units: battle.units.map((u) =>
        u.id === enemyGuard.id ? { ...u, hp: 0, shield: 0, alive: false } : u
      ),
    };
    const killRes = applyPostBattleCapitalGuardianState(
      pilot,
      killedBattle,
      admin,
      () => 0.1
    );
    expect(killRes.enemyGuardianKilled).toBe(true);
    expect(killRes.rewardResult).not.toBeNull();

    const expCardId = getHighestExpBuffCardId('highest')!;
    const creditVoucherId = getHighestCreditVoucherId(admin)!;

    // 1x grants
    expect(killRes.pilot.credits).toBe(1_000_000);
    expect(killRes.pilot.warPoints).toBe(10_000);
    expect(killRes.pilot.buffCards?.[expCardId]).toBe(10);
    expect(killRes.pilot.vouchers?.[creditVoucherId]).toBe(10);
    const skillChests1x = (killRes.pilot.consumables ?? [])
      .filter((c) => c.kind === 'skill_chest_active' || c.kind === 'skill_chest_passive')
      .reduce((sum, c) => sum + c.quantity, 0);
    expect(skillChests1x).toBe(3);

    const qtyBox1x = (rowId: string) =>
      (killRes.pilot.consumables ?? []).find(
        (c) => c.kind === 'mystery_box' && c.templateId === rowId
      )?.quantity ?? 0;
    expect(qtyBox1x('hom_vat_tu_bi_an_than_thoai')).toBe(50);
    expect(qtyBox1x('hom_module_bi_an_than_thoai')).toBe(5);
    expect(qtyBox1x('hom_the_bi_an_than_thoai')).toBe(30);
    expect(qtyBox1x('hom_the_chien_cong_bi_an_than_thoai')).toBe(10);
    expect(killRes.pilot.cards?.['card_wp_5000']).toBe(10);

    // 4 mythic boxes and WP card are now granted — no skipped log line
    expect(killRes.rewardResult!.skippedNames).toEqual([]);
    expect(killRes.rewardResult!.logs).toEqual([]);
    expect(killRes.rewardResult!.logEntries).toEqual([]);

    // ONE public news line exists ("Thủ hộ <tên phe địch> đã bị hạ tại <thủ đô>")
    const killNews = (killRes.pilot.worldNews ?? []).filter(
      (n) => n.kind === 'guardian_killed'
    );
    expect(killNews.length).toBe(1);
    const formattedNews = formatWorldNewsEntry(killNews[0], {
      lang: 'vi',
      bands: [],
      t: (key, vars) => translate('vi', key as Parameters<typeof translate>[1], vars),
    });
    expect(formattedNews).toContain('Thủ hộ ');
    expect(formattedNews).toContain('đã bị hạ tại');
    expect(formattedNews).toContain(hostileCapital.name);

    // finalMultiple 2.0 doubles all granted rewards
    const doubleRes = grantGuardianReward(
      pilot,
      admin.capitalGuardian,
      2.0,
      () => 0.1,
      admin
    );
    expect(doubleRes.pilot.credits).toBe(2_000_000);
    expect(doubleRes.pilot.warPoints).toBe(20_000);
    expect(doubleRes.pilot.buffCards?.[expCardId]).toBe(20);
    expect(doubleRes.pilot.vouchers?.[creditVoucherId]).toBe(20);
    expect(doubleRes.pilot.cards?.['card_wp_5000']).toBe(20);
    const skillChests2x = (doubleRes.pilot.consumables ?? [])
      .filter((c) => c.kind === 'skill_chest_active' || c.kind === 'skill_chest_passive')
      .reduce((sum, c) => sum + c.quantity, 0);
    expect(skillChests2x).toBe(6);
    const qtyBox2x = (rowId: string) =>
      (doubleRes.pilot.consumables ?? []).find(
        (c) => c.kind === 'mystery_box' && c.templateId === rowId
      )?.quantity ?? 0;
    expect(qtyBox2x('hom_vat_tu_bi_an_than_thoai')).toBe(100);
    expect(qtyBox2x('hom_module_bi_an_than_thoai')).toBe(10);
    expect(qtyBox2x('hom_the_bi_an_than_thoai')).toBe(60);
    expect(qtyBox2x('hom_the_chien_cong_bi_an_than_thoai')).toBe(20);
    expect(doubleRes.skippedNames).toEqual([]);
    expect(doubleRes.logs).toEqual([]);
  });
});
