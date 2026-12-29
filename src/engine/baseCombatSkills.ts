import {
  BASE_COMBAT_SKILL_BY_ID,
  BASE_COMBAT_SKILL_DEFS,
  getBaseCombatSkillName,
  getSkillNum,
  getSkillNumArr,
  sanitizeBaseCombatSkillsConfig,
} from '../data/baseCombatSkills';
import { getBuildingBac } from '../data/baseBuildings';
import { getMapNodes } from '../data/maps';
import type {
  ActiveBaseCombatSkillInstance,
  AdminConfig,
  BaseCombatSkillId,
  BaseCombatSkillsConfig,
  BattleBaseCombatSkillPassiveMods,
  BattleBaseCombatSkillsState,
  BattleEvent,
  BattleKind,
  BattleState,
  CombatLogEntry,
  CombatSide,
  CombatUnit,
  FloatingPopup,
  PilotAccount,
  SectorDefinition,
} from '../types/game';
import { getStatusEntry } from '../data/statusEffects';
import { getSectorBaseTypeRow } from './baseTypes';
import { isUnitStealthed } from './combatStats';
import { applyShieldThenHull, removeStatus } from './combatTargeting';
import { getSectorFaction } from './frontline';
import { isPirateIncidentId } from './pirates';
import { addOrRefreshStatus } from './prestage';
import { applyStatusWithMeta } from './statusEngine';

export interface EvaluateBaseCombatSkillsParams {
  pilot: PilotAccount;
  sector: SectorDefinition;
  kind: BattleKind;
  sourceId?: string | null;
  adminConfig?: Partial<AdminConfig>;
}

export function getBaseCombatSkillTypeMult(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'>,
  cfg: BaseCombatSkillsConfig,
  adminConfig?: Partial<AdminConfig>
): number {
  const row = getSectorBaseTypeRow(sector, adminConfig?.baseTypes);
  const byRow = row ? cfg.typeMult[row.id] : undefined;
  if (typeof byRow === 'number' && Number.isFinite(byRow)) return byRow;
  const byType = sector.baseType ? cfg.typeMult[sector.baseType] : undefined;
  if (typeof byType === 'number' && Number.isFinite(byType)) return byType;
  return 1;
}

export function computeBaseCombatSkillPassiveMods(
  skills: readonly ActiveBaseCombatSkillInstance[],
  typeMult: number,
  cfg: BaseCombatSkillsConfig
): BattleBaseCombatSkillPassiveMods {
  let defPct = 0;
  let atkPct = 0;
  let critAddPct = 0;
  let dmgVsStealthFastPct = 0;
  let enemyEvaDeltaPct = 0;
  let enemyAccDeltaPct = 0;

  for (const sk of skills) {
    const b = sk.bac;
    if (sk.id === '#1') {
      const val =
        (getSkillNum(cfg, '#1', 'defBasePct') +
          getSkillNum(cfg, '#1', 'defPerTierPct') * (b - 1)) *
        typeMult;
      defPct += val;
    } else if (sk.id === '#9') {
      dmgVsStealthFastPct +=
        getSkillNum(cfg, '#9', 'dmgVsStealthFastPct') * typeMult;
      enemyEvaDeltaPct -=
        getSkillNum(cfg, '#9', 'enemyEvaMinusPct') * typeMult;
    } else if (sk.id === '#11') {
      const minus =
        (getSkillNum(cfg, '#11', 'enemyAccBaseMinusPct') +
          getSkillNum(cfg, '#11', 'enemyAccPerTierMinusPct') * (b - 1)) *
        typeMult;
      enemyAccDeltaPct -= minus;
    } else if (sk.id === '#16') {
      const crit =
        (getSkillNum(cfg, '#16', 'critBasePct') +
          getSkillNum(cfg, '#16', 'critPerTierPct') * (b - 1)) *
        typeMult;
      critAddPct += crit;
    } else if (sk.id === '#18') {
      const atk =
        (getSkillNum(cfg, '#18', 'atkBasePct') +
          getSkillNum(cfg, '#18', 'atkPerTierPct') * (b - 1)) *
        typeMult;
      const def =
        (getSkillNum(cfg, '#18', 'defBasePct') +
          getSkillNum(cfg, '#18', 'defPerTierPct') * (b - 1)) *
        typeMult;
      atkPct += atk;
      defPct += def;
    }
  }

  return {
    defPct,
    atkPct,
    critAddPct,
    dmgVsStealthFastPct,
    enemyEvaDeltaPct,
    enemyAccDeltaPct,
  };
}

/**
 * Resolves all active base combat skills from built buildings (level >= 1) on a sector.
 * Same skill from two buildings counts once at the higher tier (tie-break higher level).
 */
export function resolveActiveBaseCombatSkills(
  buildings: readonly { id: string; level: number }[] | undefined | null
): ActiveBaseCombatSkillInstance[] {
  if (!Array.isArray(buildings) || buildings.length === 0) return [];
  const bestBySkill = new Map<BaseCombatSkillId, ActiveBaseCombatSkillInstance>();

  for (const bInst of buildings) {
    if (!bInst || typeof bInst.level !== 'number' || bInst.level < 1) continue;
    const level = Math.floor(bInst.level);
    const bac = getBuildingBac(level);
    for (const def of BASE_COMBAT_SKILL_DEFS) {
      if (!def.buildingIds.includes(bInst.id)) continue;
      if (bac < def.unlockTier) continue;
      const prev = bestBySkill.get(def.id);
      if (
        !prev ||
        bac > prev.bac ||
        (bac === prev.bac && level > prev.level)
      ) {
        bestBySkill.set(def.id, {
          id: def.id,
          buildingId: bInst.id,
          level,
          bac,
        });
      }
    }
  }

  const out: ActiveBaseCombatSkillInstance[] = [];
  for (const def of BASE_COMBAT_SKILL_DEFS) {
    const inst = bestBySkill.get(def.id);
    if (inst) out.push(inst);
  }
  return out;
}

export function evaluateBaseCombatSkillsAtBattleStart(
  params: EvaluateBaseCombatSkillsParams
): BattleBaseCombatSkillsState | null {
  const { pilot, sector, kind, sourceId, adminConfig } = params;
  const cfg = sanitizeBaseCombatSkillsConfig(adminConfig?.baseCombatSkills);
  if (!cfg.switchOn) return null;
  if (kind === 'event' && isPirateIncidentId(sourceId)) return null;
  if (cfg.kinds !== 'all' && !cfg.kinds.includes(kind)) return null;

  // Must be a real map base sector with baseState + life
  const mapNodes = getMapNodes();
  if (!mapNodes.some((n) => n.id === sector.id)) return null;
  const baseState = pilot.baseStates?.[sector.id];
  if (!baseState?.life) return null;

  const holderFaction = getSectorFaction(pilot, sector.id);
  if (holderFaction !== 'allied' && holderFaction !== 'hostile') return null;
  const holderSide: CombatSide = holderFaction === 'allied' ? 'ally' : 'enemy';

  const skills = resolveActiveBaseCombatSkills(baseState.life.buildings);
  if (skills.length === 0) return null;

  const typeMult = getBaseCombatSkillTypeMult(sector, cfg, adminConfig);
  const passiveMods = computeBaseCombatSkillPassiveMods(skills, typeMult, cfg);

  return {
    active: true,
    sectorId: sector.id,
    baseName: sector.name,
    holderSide,
    typeMult,
    skills,
    passiveMods,
    lastProcessedRound: 0,
    lastFiredRound: {},
    usesCount: {},
    usedOnce: {},
    activeDrones: null,
  };
}

export function buildBaseCombatSkillsStartLog(
  state: BattleBaseCombatSkillsState,
  round = 1
): CombatLogEntry {
  const namesVi = state.skills
    .map((s) => getBaseCombatSkillName(s.id, 'vi'))
    .join(', ');
  const namesEn = state.skills
    .map((s) => getBaseCombatSkillName(s.id, 'en'))
    .join(', ');
  return {
    id: `base_skills_start_${state.sectorId}_r${round}`,
    round,
    actorName: state.baseName,
    actorSide: state.holderSide,
    tag: 'SYSTEM',
    templateKey: 'log.baseSkillsStart',
    params: {
      base: state.baseName,
      skills: namesVi,
      skillsVi: namesVi,
      skillsEn: namesEn,
    },
  };
}

export interface BaseCombatSkillsRoundStartOptions {
  round?: number;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
}

export interface BaseCombatSkillsRoundStartResult {
  fired: boolean;
  units: CombatUnit[];
  baseCombatSkills: BattleBaseCombatSkillsState | undefined;
  logs: CombatLogEntry[];
  events: BattleEvent[];
  popups: FloatingPopup[];
  triggeredSkills: BaseCombatSkillId[];
  killedUnitIds: string[];
}

export function onBaseCombatSkillsRoundStart(
  battle: Pick<BattleState, 'units' | 'baseCombatSkills' | 'round'>,
  options: BaseCombatSkillsRoundStartOptions = {}
): BaseCombatSkillsRoundStartResult {
  const state = battle.baseCombatSkills;
  const round = options.round ?? battle.round;
  if (!state || !state.active || state.skills.length === 0) {
    return {
      fired: false,
      units: battle.units,
      baseCombatSkills: state,
      logs: [],
      events: [],
      popups: [],
      triggeredSkills: [],
      killedUnitIds: [],
    };
  }

  const cfg = sanitizeBaseCombatSkillsConfig(
    options.adminConfig?.baseCombatSkills
  );
  if (!cfg.switchOn || round <= state.lastProcessedRound) {
    return {
      fired: false,
      units: battle.units,
      baseCombatSkills: state,
      logs: [],
      events: [],
      popups: [],
      triggeredSkills: [],
      killedUnitIds: [],
    };
  }

  const rng = options.rng ?? Math.random;
  const capPct = cfg.perHitCapPct;
  const godMode = Boolean(options.adminConfig?.godMode);
  const holderSide: CombatSide = state.holderSide;
  const enemySide: CombatSide = holderSide === 'ally' ? 'enemy' : 'ally';
  const typeMult = state.typeMult;

  let nextUnits = battle.units.map((u) => ({
    ...u,
    statuses: u.statuses.map((s) => ({ ...s })),
  }));
  const nextState: BattleBaseCombatSkillsState = {
    ...state,
    lastProcessedRound: round,
    lastFiredRound: { ...state.lastFiredRound },
    usesCount: { ...state.usesCount },
    usedOnce: { ...state.usedOnce },
    activeDrones: state.activeDrones ? { ...state.activeDrones } : null,
  };

  const logs: CombatLogEntry[] = [];
  const events: BattleEvent[] = [];
  const popups: FloatingPopup[] = [];
  const triggeredSkills: BaseCombatSkillId[] = [];
  const killedUnitIds: string[] = [];

  const byId = new Map<BaseCombatSkillId, ActiveBaseCombatSkillInstance>(
    state.skills.map((s) => [s.id, s])
  );

  const pushCastLog = (
    skillId: BaseCombatSkillId,
    detailVi: string,
    detailEn: string,
    extra?: { damage?: number; targets?: number }
  ) => {
    const def = BASE_COMBAT_SKILL_BY_ID[skillId];
    logs.push({
      id: `bs_log_${def.code}_r${round}_${logs.length}_${state.sectorId}`,
      round,
      actorName: state.baseName,
      actorSide: holderSide,
      tag: 'SKILL',
      templateKey: 'log.baseSkillCast',
      params: {
        base: state.baseName,
        skill: def.nameVi,
        skillVi: def.nameVi,
        skillEn: def.nameEn,
        detail: detailVi,
        detailVi,
        detailEn,
        ...(extra?.damage !== undefined ? { damage: Math.round(extra.damage) } : {}),
        ...(extra?.targets !== undefined ? { targets: extra.targets } : {}),
      },
    });
  };

  const dealFixedDamageToUnit = (
    unitId: string,
    rawDmg: number,
    ignoreShield: boolean,
    skillId: BaseCombatSkillId,
    eventSuffix = ''
  ): { dealt: number; killed: boolean; targetAlive: boolean } => {
    const idx = nextUnits.findIndex((u) => u.id === unitId);
    if (idx < 0) return { dealt: 0, killed: false, targetAlive: false };
    const u = nextUnits[idx];
    if (!u.alive) return { dealt: 0, killed: false, targetAlive: false };

    const capDmg = Math.floor((Math.max(0, u.hp) * capPct) / 100);
    const actualDmg =
      godMode && u.isPlayer
        ? 0
        : Math.max(0, Math.min(Math.round(rawDmg), capDmg));
    const res = applyShieldThenHull(u, actualDmg, { ignoreShield });
    const dealt = res.shieldLost + res.hullDamage;
    const nextAlive = res.nextHp > 0;
    if (!nextAlive && u.alive) {
      killedUnitIds.push(u.id);
    }

    if (dealt > 0) {
      popups.push({
        id: `bs_pop_${skillId}_r${round}_${u.id}${eventSuffix}`,
        unitId: u.id,
        text: `-${dealt}`,
        tone: 'damage',
      });
    }
    events.push({
      id: `bs_ev_${skillId}_r${round}_${u.id}${eventSuffix}`,
      round,
      turn: 0,
      actorId: `base_${state.sectorId}`,
      targetId: u.id,
      type: 'damage',
      amount: dealt,
      shieldAbsorbed: res.shieldLost,
      hpDamage: res.hullDamage,
      skillId,
    });

    nextUnits[idx] = {
      ...u,
      hp: res.nextHp,
      shield: res.nextShield,
      alive: nextAlive,
      animState: nextAlive ? u.animState : 'destroyed',
    };
    return { dealt, killed: !nextAlive && u.alive, targetAlive: nextAlive };
  };

  const restoreHolderShieldPct = (
    skillId: BaseCombatSkillId,
    pct: number
  ): { totalRestored: number; affected: number } => {
    let totalRestored = 0;
    let affected = 0;
    nextUnits = nextUnits.map((u) => {
      if (!u.alive || u.side !== holderSide || u.derived.maxShield <= 0) {
        return u;
      }
      const gain = Math.round((u.derived.maxShield * pct) / 100);
      const nextShield = Math.min(u.derived.maxShield, u.shield + gain);
      const actual = Math.max(0, nextShield - u.shield);
      if (actual > 0) {
        totalRestored += actual;
        affected += 1;
        popups.push({
          id: `bs_shd_${skillId}_r${round}_${u.id}`,
          unitId: u.id,
          text: `+${actual} SHD`,
          tone: 'shield',
        });
      }
      return { ...u, shield: nextShield };
    });
    return { totalRestored, affected };
  };

  // #2 Hỏa lực hỗ trợ (thap_laser, III): round start 15% + 5% per tier, cooldown 3;
  // every enemy takes (1000 * b + 2% * b max HP) * typeMult
  const sk2 = byId.get('#2');
  if (sk2) {
    const cd = getSkillNum(cfg, '#2', 'cooldownRounds');
    const last = nextState.lastFiredRound['#2'];
    const ready = last === undefined || round - last > cd;
    const chance = Math.min(
      100,
      getSkillNum(cfg, '#2', 'chanceBasePct') +
        getSkillNum(cfg, '#2', 'chancePerTierPct') * (sk2.bac - 1)
    );
    const targets = nextUnits.filter((u) => u.alive && u.side === enemySide);
    if (ready && targets.length > 0 && chance > 0 && rng() * 100 < chance) {
      const flat = getSkillNum(cfg, '#2', 'flatPerTier') * sk2.bac;
      const pctMaxHp = getSkillNum(cfg, '#2', 'maxHpPctPerTier') * sk2.bac;
      let totalDmg = 0;
      for (const t of targets) {
        const raw = (flat + (t.derived.maxHp * pctMaxHp) / 100) * typeMult;
        totalDmg += dealFixedDamageToUnit(t.id, raw, false, '#2').dealt;
      }
      nextState.lastFiredRound['#2'] = round;
      triggeredSkills.push('#2');
      pushCastLog(
        '#2',
        `gây ${Math.round(totalDmg)} sát thương lên ${targets.length} mục tiêu`,
        `deals ${Math.round(totalDmg)} damage to ${targets.length} targets`,
        { damage: totalDmg, targets: targets.length }
      );
    }
  }

  // #3 Tái tạo khiên (may_phat_khien, I): every 10 rounds from 10;
  // holder shields + (10% + 5% per tier + 1% per level above 1) * typeMult of max shield
  const sk3 = byId.get('#3');
  if (sk3) {
    const startR = Math.max(1, Math.floor(getSkillNum(cfg, '#3', 'startRound')));
    const everyR = Math.max(1, Math.floor(getSkillNum(cfg, '#3', 'everyRounds')));
    if (round >= startR && (round - startR) % everyR === 0) {
      const pct =
        (getSkillNum(cfg, '#3', 'shieldBasePct') +
          getSkillNum(cfg, '#3', 'shieldPerTierPct') * (sk3.bac - 1) +
          getSkillNum(cfg, '#3', 'shieldPerLevelPct') *
            Math.max(0, sk3.level - 1)) *
        typeMult;
      const holderAlive = nextUnits.filter(
        (u) => u.alive && u.side === holderSide && u.derived.maxShield > 0
      );
      if (holderAlive.length > 0 && pct > 0) {
        const res = restoreHolderShieldPct('#3', pct);
        nextState.lastFiredRound['#3'] = round;
        triggeredSkills.push('#3');
        pushCastLog(
          '#3',
          `hồi ${Math.round(res.totalRestored)} khiên cho ${holderAlive.length} đơn vị`,
          `restores ${Math.round(res.totalRestored)} shield to ${holderAlive.length} units`
        );
      }
    }
  }

  // #4 Lá chắn khẩn cấp (may_phat_khien, III): once, when holder total shield < 30%;
  // shields + 25% of max (b=3) or 30% (b>=4), multiplied by typeMult
  const sk4 = byId.get('#4');
  if (sk4 && !nextState.usedOnce['#4']) {
    const holderWithShield = nextUnits.filter(
      (u) => u.alive && u.side === holderSide && u.derived.maxShield > 0
    );
    const totalMax = holderWithShield.reduce(
      (sum, u) => sum + u.derived.maxShield,
      0
    );
    const totalCur = holderWithShield.reduce((sum, u) => sum + u.shield, 0);
    const threshold = getSkillNum(cfg, '#4', 'triggerBelowShieldPct');
    if (totalMax > 0 && (totalCur / totalMax) * 100 < threshold) {
      const basePct =
        sk4.bac >= 4
          ? getSkillNum(cfg, '#4', 'shieldB4Pct')
          : getSkillNum(cfg, '#4', 'shieldB3Pct');
      const pct = basePct * typeMult;
      const res = restoreHolderShieldPct('#4', pct);
      nextState.usedOnce['#4'] = true;
      nextState.lastFiredRound['#4'] = round;
      triggeredSkills.push('#4');
      pushCastLog(
        '#4',
        `kích hoạt khẩn cấp, hồi ${Math.round(res.totalRestored)} khiên`,
        `emergency activation, restores ${Math.round(res.totalRestored)} shield`
      );
    }
  }

  // #5 Phát bắn xuyên giáp (phao_railgun, I): every 5 rounds, 10% + 5% per tier;
  // highest-HP enemy takes (8% + 1% * max(0, b-2)) * typeMult max HP, pierces shield.
  // #6 Khóa mục tiêu (phao_railgun, III): when #5 hits, 50%: target takes +15%*typeMult dmg for 2 rounds.
  const sk5 = byId.get('#5');
  if (sk5) {
    const everyR = Math.max(1, Math.floor(getSkillNum(cfg, '#5', 'everyRounds')));
    const chance = Math.min(
      100,
      getSkillNum(cfg, '#5', 'chanceBasePct') +
        getSkillNum(cfg, '#5', 'chancePerTierPct') * (sk5.bac - 1)
    );
    const aliveEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide
    );
    if (
      round >= everyR &&
      round % everyR === 0 &&
      aliveEnemies.length > 0 &&
      chance > 0 &&
      rng() * 100 < chance
    ) {
      let target = aliveEnemies[0];
      for (let i = 1; i < aliveEnemies.length; i++) {
        const cand = aliveEnemies[i];
        if (
          cand.hp > target.hp ||
          (cand.hp === target.hp && cand.derived.maxHp > target.derived.maxHp)
        ) {
          target = cand;
        }
      }
      const pctMaxHp =
        (getSkillNum(cfg, '#5', 'maxHpBasePct') +
          getSkillNum(cfg, '#5', 'maxHpAboveB2PerTierPct') *
            Math.max(0, sk5.bac - 2)) *
        typeMult;
      const raw = (target.derived.maxHp * pctMaxHp) / 100;
      const hitRes = dealFixedDamageToUnit(target.id, raw, true, '#5');
      nextState.lastFiredRound['#5'] = round;
      triggeredSkills.push('#5');
      pushCastLog(
        '#5',
        `xuyên khiên gây ${Math.round(hitRes.dealt)} sát thương lên ${target.name}`,
        `pierces shield for ${Math.round(hitRes.dealt)} damage to ${target.name}`,
        { damage: hitRes.dealt, targets: 1 }
      );

      // #6 Khóa mục tiêu
      const sk6 = byId.get('#6');
      if (sk6 && hitRes.targetAlive) {
        const lockChance = getSkillNum(cfg, '#6', 'chancePct');
        if (lockChance > 0 && rng() * 100 < lockChance) {
          const dmgTakenPct =
            getSkillNum(cfg, '#6', 'dmgTakenPct') * typeMult;
          const dur = Math.max(
            1,
            Math.floor(getSkillNum(cfg, '#6', 'durationRounds'))
          );
          const tIdx = nextUnits.findIndex((u) => u.id === target.id);
          if (tIdx >= 0 && nextUnits[tIdx].alive) {
            nextUnits[tIdx] = {
              ...nextUnits[tIdx],
              statuses: addOrRefreshStatus(nextUnits[tIdx].statuses, {
                type: 'vulnerable',
                turnsRemaining: dur,
                magnitude: dmgTakenPct / 100,
                sourceSkillId: '#6',
              }),
            };
            popups.push({
              id: `bs_lock_r${round}_${target.id}`,
              unitId: target.id,
              text: `+${Math.round(dmgTakenPct)}% DMG`,
              tone: 'status',
            });
            nextState.lastFiredRound['#6'] = round;
            triggeredSkills.push('#6');
            pushCastLog(
              '#6',
              `đánh dấu ${target.name} (+${Math.round(dmgTakenPct * 10) / 10}% sát thương nhận, ${dur} vòng)`,
              `locks ${target.name} (+${Math.round(dmgTakenPct * 10) / 10}% damage taken, ${dur} rounds)`
            );
          }
        }
      }
    }
  }

  // #7 Mưa tên lửa (ten_lua_tam_xa, I): every 6 rounds, 20% + 5% per tier;
  // enemy back row takes (4% max HP + 300 * b) * typeMult
  const sk7 = byId.get('#7');
  if (sk7) {
    const everyR = Math.max(1, Math.floor(getSkillNum(cfg, '#7', 'everyRounds')));
    const chance = Math.min(
      100,
      getSkillNum(cfg, '#7', 'chanceBasePct') +
        getSkillNum(cfg, '#7', 'chancePerTierPct') * (sk7.bac - 1)
    );
    const backEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide && u.row === 'back'
    );
    if (
      round >= everyR &&
      round % everyR === 0 &&
      backEnemies.length > 0 &&
      chance > 0 &&
      rng() * 100 < chance
    ) {
      const pctMaxHp = getSkillNum(cfg, '#7', 'maxHpPct');
      const flat = getSkillNum(cfg, '#7', 'flatPerTier') * sk7.bac;
      let totalDmg = 0;
      for (const t of backEnemies) {
        const raw = ((t.derived.maxHp * pctMaxHp) / 100 + flat) * typeMult;
        totalDmg += dealFixedDamageToUnit(t.id, raw, false, '#7').dealt;
      }
      nextState.lastFiredRound['#7'] = round;
      triggeredSkills.push('#7');
      pushCastLog(
        '#7',
        `gây ${Math.round(totalDmg)} sát thương lên ${backEnemies.length} mục tiêu hàng sau`,
        `deals ${Math.round(totalDmg)} damage to ${backEnemies.length} back-row targets`,
        { damage: totalDmg, targets: backEnemies.length }
      );
    }
  }

  // #8 Đòn phủ đầu (ten_lua_tam_xa, III): once; tries at rounds 1/5/10/15 with 90/80/70/50%;
  // all enemies take (5% * typeMult) max HP
  const sk8 = byId.get('#8');
  if (sk8 && !nextState.usedOnce['#8']) {
    const tryRounds = getSkillNumArr(cfg, '#8', 'tryRounds');
    const tryChances = getSkillNumArr(cfg, '#8', 'tryChancesPct');
    const idx = tryRounds.indexOf(round);
    const aliveEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide
    );
    if (idx >= 0 && aliveEnemies.length > 0) {
      const chance = tryChances[idx] ?? 0;
      if (chance > 0 && rng() * 100 < chance) {
        const pctMaxHp = getSkillNum(cfg, '#8', 'maxHpPct') * typeMult;
        let totalDmg = 0;
        for (const t of aliveEnemies) {
          const raw = (t.derived.maxHp * pctMaxHp) / 100;
          totalDmg += dealFixedDamageToUnit(t.id, raw, false, '#8').dealt;
        }
        nextState.usedOnce['#8'] = true;
        nextState.lastFiredRound['#8'] = round;
        triggeredSkills.push('#8');
        pushCastLog(
          '#8',
          `gây ${Math.round(totalDmg)} sát thương lên ${aliveEnemies.length} mục tiêu`,
          `deals ${Math.round(totalDmg)} damage to ${aliveEnemies.length} targets`,
          { damage: totalDmg, targets: aliveEnemies.length }
        );
      }
    }
  }

  // #10 Lộ diện (be_ten_lua_phong_khong or tram_radar, III, counted once at higher tier):
  // from round 2, 30%, max 3 uses, cooldown 10/8/5 at b 3/4/5; reveals b-2 stealthed enemies.
  const sk10 = byId.get('#10');
  if (sk10) {
    const startR = Math.max(1, Math.floor(getSkillNum(cfg, '#10', 'startRound')));
    const maxUses = Math.floor(getSkillNum(cfg, '#10', 'maxUses'));
    const used = nextState.usesCount['#10'] ?? 0;
    const cd =
      sk10.bac >= 5
        ? getSkillNum(cfg, '#10', 'cooldownB5')
        : sk10.bac === 4
          ? getSkillNum(cfg, '#10', 'cooldownB4')
          : getSkillNum(cfg, '#10', 'cooldownB3');
    const last = nextState.lastFiredRound['#10'];
    const ready = last === undefined || round - last > cd;
    const chance = getSkillNum(cfg, '#10', 'chancePct');
    const stealthedEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide && isUnitStealthed(u)
    );
    if (
      round >= startR &&
      used < maxUses &&
      ready &&
      stealthedEnemies.length > 0 &&
      chance > 0 &&
      rng() * 100 < chance
    ) {
      const revealCount = Math.max(1, sk10.bac - 2);
      const picked = stealthedEnemies.slice(0, revealCount);
      const pickedIds = new Set(picked.map((u) => u.id));
      nextUnits = nextUnits.map((u) => {
        if (!pickedIds.has(u.id)) return u;
        return {
          ...u,
          statuses: removeStatus(u.statuses, 'stealth'),
          revealedThisRound: true,
        };
      });
      for (const t of picked) {
        popups.push({
          id: `bs_rev_r${round}_${t.id}`,
          unitId: t.id,
          text: 'REVEALED',
          tone: 'status',
        });
      }
      nextState.usesCount['#10'] = used + 1;
      nextState.lastFiredRound['#10'] = round;
      triggeredSkills.push('#10');
      const names = picked.map((u) => u.name).join(', ');
      pushCastLog(
        '#10',
        `lộ diện ${picked.length} mục tiêu tàng hình (${names})`,
        `reveals ${picked.length} stealthed targets (${names})`
      );
    }
  }

  // #12 Cắt liên lạc (tram_gay_nhieu, III): every 8 rounds, 30%:
  // one random enemy gets the existing stun (CC02) for 1 turn.
  const sk12 = byId.get('#12');
  if (sk12) {
    const everyR = Math.max(1, Math.floor(getSkillNum(cfg, '#12', 'everyRounds')));
    const chance = getSkillNum(cfg, '#12', 'chancePct');
    const stunTurns = Math.max(1, Math.floor(getSkillNum(cfg, '#12', 'stunTurns')));
    const aliveEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide
    );
    if (
      round >= everyR &&
      round % everyR === 0 &&
      aliveEnemies.length > 0 &&
      chance > 0 &&
      rng() * 100 < chance
    ) {
      const target =
        aliveEnemies[Math.min(aliveEnemies.length - 1, Math.floor(rng() * aliveEnemies.length))];
      const cc02 = getStatusEntry('CC02');
      if (cc02) {
        const tIdx = nextUnits.findIndex((u) => u.id === target.id);
        if (tIdx >= 0 && nextUnits[tIdx].alive) {
          const applied = applyStatusWithMeta(nextUnits[tIdx].statuses, cc02, {
            turns: stunTurns,
            adminConfig: options.adminConfig as AdminConfig | undefined,
            targetUnit: nextUnits[tIdx],
          });
          nextUnits[tIdx] = {
            ...nextUnits[tIdx],
            statuses: applied.statuses,
          };
          nextState.lastFiredRound['#12'] = round;
          triggeredSkills.push('#12');
          if (applied.applied) {
            popups.push({
              id: `bs_stun_r${round}_${target.id}`,
              unitId: target.id,
              text: 'STUN',
              tone: 'status',
            });
            pushCastLog(
              '#12',
              `gây tê liệt ${target.name} (${stunTurns} lượt)`,
              `stuns ${target.name} (${stunTurns} turn)`
            );
          } else {
            pushCastLog(
              '#12',
              `${target.name} kháng tê liệt`,
              `${target.name} resisted stun`
            );
          }
        }
      }
    }
  }

  // #13 Mìn chiến trường (luoi_min, I): once; tries rounds 1-5 with 90/80/70/60/50%;
  // enemy front row takes (6% max HP + 300 * b) * typeMult and Speed -30 * b * typeMult for 2 rounds.
  const sk13 = byId.get('#13');
  if (sk13 && !nextState.usedOnce['#13']) {
    const tryRounds = getSkillNumArr(cfg, '#13', 'tryRounds');
    const tryChances = getSkillNumArr(cfg, '#13', 'tryChancesPct');
    const idx = tryRounds.indexOf(round);
    const frontEnemies = nextUnits.filter(
      (u) => u.alive && u.side === enemySide && u.row === 'front'
    );
    if (idx >= 0 && frontEnemies.length > 0) {
      const chance = tryChances[idx] ?? 0;
      if (chance > 0 && rng() * 100 < chance) {
        const pctMaxHp = getSkillNum(cfg, '#13', 'maxHpPct');
        const flat = getSkillNum(cfg, '#13', 'flatPerTier') * sk13.bac;
        const speedPenalty = Math.round(
          getSkillNum(cfg, '#13', 'speedMinusPerTier') * sk13.bac * typeMult
        );
        const dur = Math.max(
          1,
          Math.floor(getSkillNum(cfg, '#13', 'durationRounds'))
        );
        let totalDmg = 0;
        for (const t of frontEnemies) {
          const raw = ((t.derived.maxHp * pctMaxHp) / 100 + flat) * typeMult;
          const hit = dealFixedDamageToUnit(t.id, raw, false, '#13');
          totalDmg += hit.dealt;
          if (hit.targetAlive && speedPenalty > 0) {
            const tIdx = nextUnits.findIndex((u) => u.id === t.id);
            if (tIdx >= 0) {
              nextUnits[tIdx] = {
                ...nextUnits[tIdx],
                statuses: addOrRefreshStatus(nextUnits[tIdx].statuses, {
                  type: 'slow',
                  turnsRemaining: dur,
                  magnitude: speedPenalty,
                  sourceSkillId: '#13',
                }),
              };
            }
          }
        }
        nextState.usedOnce['#13'] = true;
        nextState.lastFiredRound['#13'] = round;
        triggeredSkills.push('#13');
        pushCastLog(
          '#13',
          `gây ${Math.round(totalDmg)} sát thương lên ${frontEnemies.length} mục tiêu hàng đầu (-${speedPenalty} Tốc độ, ${dur} vòng)`,
          `deals ${Math.round(totalDmg)} damage to ${frontEnemies.length} front-row targets (-${speedPenalty} Speed, ${dur} rounds)`,
          { damage: totalDmg, targets: frontEnemies.length }
        );
      }
    }
  }

  // #14 Phi đội drone (tt_uav_drone, I): from round 3, 30%, cooldown 5, uses b;
  // drones by b 1/1/2/2/3, invisible; for 3 rounds each drone hits a random enemy for (2% max HP + 200 * b) * typeMult; one log line per round.
  const sk14 = byId.get('#14');
  if (sk14) {
    // Check new spawn if no active squadron currently flying
    if (!nextState.activeDrones || nextState.activeDrones.remainingRounds <= 0) {
      const startR = Math.max(1, Math.floor(getSkillNum(cfg, '#14', 'startRound')));
      const cd = getSkillNum(cfg, '#14', 'cooldownRounds');
      const last = nextState.lastFiredRound['#14'];
      const ready = last === undefined || round - last > cd;
      const used = nextState.usesCount['#14'] ?? 0;
      const maxUses = sk14.bac;
      const chance = getSkillNum(cfg, '#14', 'chancePct');
      const hasEnemy = nextUnits.some((u) => u.alive && u.side === enemySide);
      if (
        round >= startR &&
        used < maxUses &&
        ready &&
        hasEnemy &&
        chance > 0 &&
        rng() * 100 < chance
      ) {
        const droneKey = `dronesB${Math.min(5, Math.max(1, sk14.bac))}`;
        const droneCount = Math.max(1, Math.floor(getSkillNum(cfg, '#14', droneKey)));
        const dur = Math.max(1, Math.floor(getSkillNum(cfg, '#14', 'durationRounds')));
        nextState.activeDrones = {
          remainingRounds: dur,
          count: droneCount,
          bac: sk14.bac,
          level: sk14.level,
        };
        nextState.usesCount['#14'] = used + 1;
        nextState.lastFiredRound['#14'] = round;
      }
    }

    // Active squadron fires once per round (one log line per round)
    if (nextState.activeDrones && nextState.activeDrones.remainingRounds > 0) {
      const sq = nextState.activeDrones;
      const pctMaxHp = getSkillNum(cfg, '#14', 'maxHpPct');
      const flat = getSkillNum(cfg, '#14', 'flatPerTier') * sq.bac;
      let totalDmg = 0;
      let hits = 0;
      for (let d = 0; d < sq.count; d++) {
        const aliveEnemies = nextUnits.filter(
          (u) => u.alive && u.side === enemySide
        );
        if (aliveEnemies.length === 0) break;
        const pick =
          aliveEnemies[
            Math.min(aliveEnemies.length - 1, Math.floor(rng() * aliveEnemies.length))
          ];
        const raw = ((pick.derived.maxHp * pctMaxHp) / 100 + flat) * typeMult;
        const res = dealFixedDamageToUnit(pick.id, raw, false, '#14', `_d${d}`);
        totalDmg += res.dealt;
        hits += 1;
      }
      if (hits > 0) {
        triggeredSkills.push('#14');
        pushCastLog(
          '#14',
          `${sq.count} drone bắn ${hits} loạt, tổng ${Math.round(totalDmg)} sát thương`,
          `${sq.count} drones fire ${hits} salvos for ${Math.round(totalDmg)} total damage`,
          { damage: totalDmg, targets: hits }
        );
      }
      const nextRem = sq.remainingRounds - 1;
      nextState.activeDrones =
        nextRem > 0 ? { ...sq, remainingRounds: nextRem } : null;
    }
  }

  // #15 Sửa chữa khẩn cấp (ben_tau, I): from round 5, uses 10 + 2 per tier,
  // cooldown 3 (2 when b>=3); lowest-HP holder GEAR under 25% heals (20% max HP + 500 * b) * typeMult.
  const sk15 = byId.get('#15');
  if (sk15) {
    const startR = Math.max(1, Math.floor(getSkillNum(cfg, '#15', 'startRound')));
    const maxUses = Math.floor(
      getSkillNum(cfg, '#15', 'usesBase') +
        getSkillNum(cfg, '#15', 'usesPerTier') * (sk15.bac - 1)
    );
    const used = nextState.usesCount['#15'] ?? 0;
    const cd =
      sk15.bac >= 3
        ? getSkillNum(cfg, '#15', 'cooldownHighBac')
        : getSkillNum(cfg, '#15', 'cooldownLowBac');
    const last = nextState.lastFiredRound['#15'];
    const ready = last === undefined || round - last > cd;
    const hpBelowPct = getSkillNum(cfg, '#15', 'hpBelowPct');
    if (round >= startR && used < maxUses && ready) {
      const candidates = nextUnits.filter(
        (u) =>
          u.alive &&
          u.side === holderSide &&
          !u.isStructure &&
          u.derived.maxHp > 0 &&
          (u.hp / u.derived.maxHp) * 100 < hpBelowPct
      );
      if (candidates.length > 0) {
        candidates.sort((a, b) => {
          const ra = a.hp / a.derived.maxHp;
          const rb = b.hp / b.derived.maxHp;
          if (ra !== rb) return ra - rb;
          return a.hp - b.hp;
        });
        const target = candidates[0];
        const healAmt = Math.round(
          ((target.derived.maxHp * getSkillNum(cfg, '#15', 'healMaxHpPct')) /
            100 +
            getSkillNum(cfg, '#15', 'healFlatPerTier') * sk15.bac) *
            typeMult
        );
        const tIdx = nextUnits.findIndex((u) => u.id === target.id);
        if (tIdx >= 0) {
          const nextHp = Math.min(
            nextUnits[tIdx].derived.maxHp,
            nextUnits[tIdx].hp + healAmt
          );
          const actualHeal = Math.max(0, nextHp - nextUnits[tIdx].hp);
          nextUnits[tIdx] = { ...nextUnits[tIdx], hp: nextHp };
          popups.push({
            id: `bs_heal_r${round}_${target.id}`,
            unitId: target.id,
            text: `+${actualHeal} HP`,
            tone: 'heal',
          });
          nextState.usesCount['#15'] = used + 1;
          nextState.lastFiredRound['#15'] = round;
          triggeredSkills.push('#15');
          pushCastLog(
            '#15',
            `hồi ${actualHeal} HP cho ${target.name}`,
            `heals ${target.name} for ${actualHeal} HP`
          );
        }
      }
    }
  }

  // #17 Tiếp tế tiền tuyến (trung_tam_logistics, I): every 10 rounds from 10, uses 3 + 1 per tier;
  // shields + (20% + 3% per tier) * typeMult and HP + (10% + 2% per tier) * typeMult.
  const sk17 = byId.get('#17');
  if (sk17) {
    const startR = Math.max(1, Math.floor(getSkillNum(cfg, '#17', 'startRound')));
    const everyR = Math.max(1, Math.floor(getSkillNum(cfg, '#17', 'everyRounds')));
    const maxUses = Math.floor(
      getSkillNum(cfg, '#17', 'usesBase') +
        getSkillNum(cfg, '#17', 'usesPerTier') * (sk17.bac - 1)
    );
    const used = nextState.usesCount['#17'] ?? 0;
    if (
      round >= startR &&
      (round - startR) % everyR === 0 &&
      used < maxUses
    ) {
      const shieldPct =
        (getSkillNum(cfg, '#17', 'shieldBasePct') +
          getSkillNum(cfg, '#17', 'shieldPerTierPct') * (sk17.bac - 1)) *
        typeMult;
      const hpPct =
        (getSkillNum(cfg, '#17', 'hpBasePct') +
          getSkillNum(cfg, '#17', 'hpPerTierPct') * (sk17.bac - 1)) *
        typeMult;
      const holderAlive = nextUnits.filter(
        (u) => u.alive && u.side === holderSide
      );
      if (holderAlive.length > 0) {
        let totalShd = 0;
        let totalHp = 0;
        nextUnits = nextUnits.map((u) => {
          if (!u.alive || u.side !== holderSide) return u;
          const shdGain =
            u.derived.maxShield > 0
              ? Math.round((u.derived.maxShield * shieldPct) / 100)
              : 0;
          const nextShd = Math.min(u.derived.maxShield, u.shield + shdGain);
          const actualShd = Math.max(0, nextShd - u.shield);
          const hpGain = Math.round((u.derived.maxHp * hpPct) / 100);
          const nextHp = Math.min(u.derived.maxHp, u.hp + hpGain);
          const actualHp = Math.max(0, nextHp - u.hp);
          totalShd += actualShd;
          totalHp += actualHp;
          if (actualHp > 0) {
            popups.push({
              id: `bs_resup_hp_r${round}_${u.id}`,
              unitId: u.id,
              text: `+${actualHp} HP`,
              tone: 'heal',
            });
          } else if (actualShd > 0) {
            popups.push({
              id: `bs_resup_shd_r${round}_${u.id}`,
              unitId: u.id,
              text: `+${actualShd} SHD`,
              tone: 'shield',
            });
          }
          return { ...u, shield: nextShd, hp: nextHp };
        });
        nextState.usesCount['#17'] = used + 1;
        nextState.lastFiredRound['#17'] = round;
        triggeredSkills.push('#17');
        pushCastLog(
          '#17',
          `hồi ${Math.round(totalShd)} khiên và ${Math.round(totalHp)} HP cho ${holderAlive.length} đơn vị`,
          `restores ${Math.round(totalShd)} shield and ${Math.round(totalHp)} HP to ${holderAlive.length} units`
        );
      }
    }
  }

  return {
    fired: triggeredSkills.length > 0,
    units: nextUnits,
    baseCombatSkills: nextState,
    logs,
    events,
    popups,
    triggeredSkills,
    killedUnitIds,
  };
}
