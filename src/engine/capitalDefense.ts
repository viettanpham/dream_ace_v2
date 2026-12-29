import type {
  AdminConfig,
  BaseCombatSkillId,
  BattleBaseCombatSkillsState,
  BattleCapitalDefenseState,
  BattleEvent,
  BattleKind,
  BattleState,
  CapitalDefenseConfig,
  CapitalDefenseStepConfig,
  CapitalDefenseStepId,
  CombatLogEntry,
  CombatSide,
  CombatUnit,
  FloatingPopup,
  PilotAccount,
  SectorDefinition,
} from '../types/game';
import { onBaseCombatSkillsRoundStart } from './baseCombatSkills';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { getBuiltBaseLevel } from './baseTypes';
import { applyShieldThenHull } from './combatTargeting';
import { isPirateIncidentId } from './pirates';
import { getSectorFaction } from './frontline';

export const CAPITAL_DEFENSE_MAX_NUM = 999_999_999;

const VALID_BATTLE_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
];

export const DEFAULT_CAPITAL_DEFENSE_STEPS: readonly CapitalDefenseStepConfig[] = [
  {
    id: 'bao_dong_do',
    nameVi: 'Báo động đỏ',
    belowAvgPct: 70,
    effect: 'capital_skills',
  },
  {
    id: 'vien_binh',
    nameVi: 'Viện binh hoàng gia',
    belowAvgPct: 50,
    extraGear: 10,
    levelPlus: 3,
  },
  {
    id: 'tu_thu',
    nameVi: 'Tử thủ',
    belowAvgPct: 30,
    defPct: 20,
    guardian: true,
  },
];

export const DEFAULT_CAPITAL_DEFENSE_CONFIG: CapitalDefenseConfig = {
  switchOn: true,
  kinds: ['assault', 'defend'],
  steps: DEFAULT_CAPITAL_DEFENSE_STEPS.map((s) => ({ ...s })),
  capitalTier: 5,
  perHitCapPct: 30,
  skill19: {
    chancePct: 30,
    cooldownRounds: 3,
    perTier: 1000,
    perLevel: 200,
  },
  skill20: {
    chancePct: 30,
    chancePerTier: 5,
    perTier: 500,
    perLevel: 300,
  },
  enhanced: {
    effectMult: 2,
    cooldown19: 2,
    chancePlus20: 30,
    perHitCapPct: 40,
  },
};

function clampInt(val: unknown, fallback: number, min = 0, max = CAPITAL_DEFENSE_MAX_NUM): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function clampPct(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, val));
}

function clampNum(val: unknown, fallback: number, min = 0, max = CAPITAL_DEFENSE_MAX_NUM): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function cloneCapitalDefenseConfig(
  cfg: CapitalDefenseConfig = DEFAULT_CAPITAL_DEFENSE_CONFIG
): CapitalDefenseConfig {
  return {
    switchOn: cfg.switchOn,
    kinds: [...cfg.kinds],
    steps: cfg.steps.map((s) => ({ ...s })),
    capitalTier: cfg.capitalTier,
    perHitCapPct: cfg.perHitCapPct,
    skill19: { ...cfg.skill19 },
    skill20: { ...cfg.skill20 },
    enhanced: { ...cfg.enhanced },
  };
}

export function sanitizeCapitalDefenseConfig(
  raw?: Partial<CapitalDefenseConfig> | null
): CapitalDefenseConfig {
  const def = DEFAULT_CAPITAL_DEFENSE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCapitalDefenseConfig(def);
  }

  let kinds: BattleKind[];
  if (Array.isArray(raw.kinds)) {
    const seen = new Set<BattleKind>();
    kinds = [];
    for (const k of raw.kinds) {
      if (
        typeof k === 'string' &&
        (VALID_BATTLE_KINDS as readonly string[]).includes(k) &&
        !seen.has(k as BattleKind)
      ) {
        seen.add(k as BattleKind);
        kinds.push(k as BattleKind);
      }
    }
  } else {
    kinds = [...def.kinds];
  }

  const rawById = new Map<CapitalDefenseStepId, Partial<CapitalDefenseStepConfig>>();
  if (Array.isArray(raw.steps)) {
    for (const item of raw.steps) {
      if (
        item &&
        typeof item === 'object' &&
        (item.id === 'bao_dong_do' || item.id === 'vien_binh' || item.id === 'tu_thu')
      ) {
        rawById.set(item.id, item);
      }
    }
  }

  const steps: CapitalDefenseStepConfig[] = def.steps.map((base) => {
    const r = rawById.get(base.id);
    if (!r) return { ...base };
    const next: CapitalDefenseStepConfig = {
      id: base.id,
      nameVi:
        typeof r.nameVi === 'string' && r.nameVi.trim().length > 0
          ? r.nameVi.trim()
          : base.nameVi,
      belowAvgPct: clampPct(r.belowAvgPct, base.belowAvgPct),
    };
    if (base.id === 'bao_dong_do') {
      next.effect = r.effect === 'capital_skills' ? 'capital_skills' : base.effect;
    } else if (base.id === 'vien_binh') {
      next.extraGear = clampInt(r.extraGear, base.extraGear ?? 10);
      next.levelPlus = clampInt(r.levelPlus, base.levelPlus ?? 3);
    } else if (base.id === 'tu_thu') {
      next.defPct = clampPct(r.defPct, base.defPct ?? 20);
      next.guardian = typeof r.guardian === 'boolean' ? r.guardian : Boolean(base.guardian);
    }
    return next;
  });

  const raw19 = raw.skill19 && typeof raw.skill19 === 'object' ? raw.skill19 : undefined;
  const raw20 = raw.skill20 && typeof raw.skill20 === 'object' ? raw.skill20 : undefined;
  const rawEnh = raw.enhanced && typeof raw.enhanced === 'object' ? raw.enhanced : undefined;

  return {
    switchOn: typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    kinds,
    steps,
    capitalTier: clampInt(raw.capitalTier, def.capitalTier),
    perHitCapPct: clampPct(raw.perHitCapPct, def.perHitCapPct),
    skill19: {
      chancePct: clampPct(raw19?.chancePct, def.skill19.chancePct),
      cooldownRounds: clampInt(raw19?.cooldownRounds, def.skill19.cooldownRounds),
      perTier: clampInt(raw19?.perTier, def.skill19.perTier),
      perLevel: clampInt(raw19?.perLevel, def.skill19.perLevel),
    },
    skill20: {
      chancePct: clampPct(raw20?.chancePct, def.skill20.chancePct),
      chancePerTier: clampPct(raw20?.chancePerTier, def.skill20.chancePerTier),
      perTier: clampInt(raw20?.perTier, def.skill20.perTier),
      perLevel: clampInt(raw20?.perLevel, def.skill20.perLevel),
    },
    enhanced: {
      effectMult: clampNum(rawEnh?.effectMult, def.enhanced.effectMult),
      cooldown19: clampInt(rawEnh?.cooldown19, def.enhanced.cooldown19),
      chancePlus20: clampPct(rawEnh?.chancePlus20, def.enhanced.chancePlus20),
      perHitCapPct: clampPct(rawEnh?.perHitCapPct, def.enhanced.perHitCapPct),
    },
  };
}

export function getCapitalDefenseAvgPct(
  pilot: PilotAccount,
  sector: SectorDefinition,
  adminConfig?: Partial<AdminConfig>
): { avgPct: number; hpPct: number; shieldPct: number } {
  const baseState = pilot.baseStates?.[sector.id];
  const siege = getBaseSiege(
    baseState,
    sector.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    sector.baseTypeVariant
  );
  const { hpPct, shieldPct } = getSiegePct(siege);
  const avgPct = (hpPct + shieldPct) / 2;
  return { avgPct, hpPct, shieldPct };
}

export interface EvaluateCapitalDefenseParams {
  pilot: PilotAccount;
  sector: SectorDefinition;
  kind: BattleKind;
  sourceId?: string | null;
  adminConfig?: Partial<AdminConfig>;
}

/**
 * BR-16a ITEM 1: Evaluate capital defense thresholds at BATTLE START.
 * Check value = avg(HP%, shield%) of the capital; every step with avgPct < belowAvgPct is active.
 * Applies to BOTH capitals for the side holding it, on configured kinds only, with no once-per-siege cap.
 */
export function evaluateCapitalDefenseAtBattleStart(
  params: EvaluateCapitalDefenseParams
): BattleCapitalDefenseState | null {
  const { pilot, sector, kind, sourceId, adminConfig } = params;
  const cfg = sanitizeCapitalDefenseConfig(adminConfig?.capitalDefense);
  if (!cfg.switchOn) return null;
  if (sector.baseType !== 'capital') return null;
  if (kind === 'event' && isPirateIncidentId(sourceId)) return null;
  if (!cfg.kinds.includes(kind)) return null;

  const holderFaction = getSectorFaction(pilot, sector.id);
  if (holderFaction !== 'allied' && holderFaction !== 'hostile') return null;
  const holderSide: CombatSide = holderFaction === 'allied' ? 'ally' : 'enemy';

  const { avgPct } = getCapitalDefenseAvgPct(pilot, sector, adminConfig);
  const activeSteps = cfg.steps.filter((step) => avgPct < step.belowAvgPct);
  if (activeSteps.length === 0) return null;

  const baseState = pilot.baseStates?.[sector.id];
  const capitalLevel = getBuiltBaseLevel(baseState?.life);

  const hasBaoDongDo = activeSteps.some(
    (s) => s.id === 'bao_dong_do' || s.effect === 'capital_skills'
  );
  const vienBinhStep = activeSteps.find((s) => s.id === 'vien_binh');
  const tuThuStep = activeSteps.find((s) => s.id === 'tu_thu');

  return {
    active: true,
    sectorId: sector.id,
    capitalName: sector.name,
    holderSide,
    avgPct,
    capitalTier: cfg.capitalTier,
    capitalLevel,
    activeStepIds: activeSteps.map((s) => s.id),
    skillsEnabled: hasBaoDongDo,
    royalExtraGear: vienBinhStep ? (vienBinhStep.extraGear ?? 0) : 0,
    royalLevelPlus: vienBinhStep ? (vienBinhStep.levelPlus ?? 0) : 0,
    royalSpawnedCount: 0,
    defPct: tuThuStep ? (tuThuStep.defPct ?? 0) : 0,
    guardianCall: Boolean(tuThuStep?.guardian),
    lastSkill19Round: null,
    lastProcessedRound: 0,
  };
}

export function buildCapitalDefenseStartLog(
  state: BattleCapitalDefenseState,
  cfgInput?: Partial<CapitalDefenseConfig> | null,
  round = 1
): CombatLogEntry {
  const cfg = sanitizeCapitalDefenseConfig(cfgInput);
  const parts: string[] = [];
  for (const step of cfg.steps) {
    if (!state.activeStepIds.includes(step.id)) continue;
    if (step.id === 'vien_binh') {
      const count =
        state.royalSpawnedCount > 0 ? state.royalSpawnedCount : state.royalExtraGear;
      parts.push(count > 0 ? `${step.nameVi} (+${count} GEAR)` : step.nameVi);
    } else {
      parts.push(step.nameVi);
    }
  }
  return {
    id: `capital_def_start_${state.sectorId}_r${round}`,
    round,
    actorName: state.capitalName,
    actorSide: state.holderSide,
    tag: 'SYSTEM',
    templateKey: 'log.capitalDefenseStart',
    params: {
      capital: state.capitalName,
      steps: parts.join(' · '),
    },
  };
}

export function getCapitalSkill19RawDamage(
  state: Pick<BattleCapitalDefenseState, 'capitalTier' | 'capitalLevel'>,
  cfg: CapitalDefenseConfig,
  enhanced: boolean
): number {
  const base = cfg.skill19.perTier * state.capitalTier + cfg.skill19.perLevel * state.capitalLevel;
  return Math.max(0, Math.round(base * (enhanced ? cfg.enhanced.effectMult : 1)));
}

export function getCapitalSkill20RawDamage(
  state: Pick<BattleCapitalDefenseState, 'capitalTier' | 'capitalLevel'>,
  cfg: CapitalDefenseConfig,
  enhanced: boolean
): number {
  const base = cfg.skill20.perTier * state.capitalTier + cfg.skill20.perLevel * state.capitalLevel;
  return Math.max(0, Math.round(base * (enhanced ? cfg.enhanced.effectMult : 1)));
}

export function getCapitalSkill20ChancePct(
  state: Pick<BattleCapitalDefenseState, 'capitalTier'>,
  cfg: CapitalDefenseConfig,
  enhanced: boolean
): number {
  const base = cfg.skill20.chancePct + cfg.skill20.chancePerTier * state.capitalTier;
  return Math.max(0, Math.min(100, base + (enhanced ? cfg.enhanced.chancePlus20 : 0)));
}

export function getCapitalSkill19CooldownRounds(
  cfg: CapitalDefenseConfig,
  enhanced: boolean
): number {
  return enhanced ? cfg.enhanced.cooldown19 : cfg.skill19.cooldownRounds;
}

export function getCapitalPerHitCapPct(
  cfg: CapitalDefenseConfig,
  enhanced: boolean
): number {
  return enhanced ? cfg.enhanced.perHitCapPct : cfg.perHitCapPct;
}

export const CAPITAL_SKILL_19_NAME_VI = 'Thánh Quang Lĩnh Vực';
export const CAPITAL_SKILL_20_NAME_VI = 'Quang Kiếm lĩnh vực';

export interface CapitalRoundStartOptions {
  round?: number;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
}

export interface CapitalRoundStartResult {
  fired: boolean;
  units: CombatUnit[];
  capitalDefense: BattleCapitalDefenseState | undefined;
  baseCombatSkills?: BattleBaseCombatSkillsState | undefined;
  logs: CombatLogEntry[];
  events: BattleEvent[];
  popups: FloatingPopup[];
  triggeredSkills: Array<'skill19' | 'skill20'>;
  triggeredBaseSkills?: BaseCombatSkillId[];
  killedUnitIds: string[];
}

/**
 * BR-16a ITEM 3 & P2K: Run capital skills #19/#20 and base combat skills at round start (including round 1).
 * Capital/base itself casts the skills (no unit, no turn) for the side holding it.
 */
export function onRoundStart(
  battle: Pick<
    BattleState,
    'units' | 'capitalDefense' | 'baseCombatSkills' | 'guardianPresent' | 'round'
  >,
  options: CapitalRoundStartOptions = {}
): CapitalRoundStartResult {
  const state = battle.capitalDefense;
  const round = options.round ?? battle.round;
  const cfg = sanitizeCapitalDefenseConfig(options.adminConfig?.capitalDefense);
  const canRunCapital =
    Boolean(state && state.active && state.skillsEnabled) &&
    cfg.switchOn &&
    round > (state?.lastProcessedRound ?? 0);

  if (!canRunCapital) {
    if (battle.baseCombatSkills?.active) {
      const bsRes = onBaseCombatSkillsRoundStart(
        {
          units: battle.units,
          baseCombatSkills: battle.baseCombatSkills,
          round,
        },
        options
      );
      return {
        fired: bsRes.fired,
        units: bsRes.units,
        capitalDefense: state,
        baseCombatSkills: bsRes.baseCombatSkills,
        logs: bsRes.logs,
        events: bsRes.events,
        popups: bsRes.popups,
        triggeredSkills: [],
        triggeredBaseSkills: bsRes.triggeredSkills,
        killedUnitIds: bsRes.killedUnitIds,
      };
    }
    return {
      fired: false,
      units: battle.units,
      capitalDefense: state,
      baseCombatSkills: battle.baseCombatSkills,
      logs: [],
      events: [],
      popups: [],
      triggeredSkills: [],
      triggeredBaseSkills: [],
      killedUnitIds: [],
    };
  }

  const activeState = state!;

  const rng = options.rng ?? Math.random;
  const isEnhanced = Boolean(battle.guardianPresent);
  const capPct = getCapitalPerHitCapPct(cfg, isEnhanced);
  const godMode = Boolean(options.adminConfig?.godMode);
  const enemySide: CombatSide = activeState.holderSide === 'ally' ? 'enemy' : 'ally';

  let nextUnits = battle.units.map((u) => ({ ...u }));
  const nextState: BattleCapitalDefenseState = {
    ...activeState,
    lastProcessedRound: round,
  };
  const logs: CombatLogEntry[] = [];
  const events: BattleEvent[] = [];
  const popups: FloatingPopup[] = [];
  const triggeredSkills: Array<'skill19' | 'skill20'> = [];
  const killedUnitIds: string[] = [];

  const applyCapitalAoeSkill = (
    skillId: 'skill19' | 'skill20',
    baseNameVi: string,
    rawDmg: number,
    ignoreShield: boolean
  ) => {
    const aliveTargets = nextUnits.filter((u) => u.alive && u.side === enemySide);
    if (aliveTargets.length === 0) return false;

    let totalDamage = 0;
    const hitCount = aliveTargets.length;
    const displayName = isEnhanced ? `${baseNameVi} · Cường hóa` : baseNameVi;

    nextUnits = nextUnits.map((u) => {
      if (!u.alive || u.side !== enemySide) return u;
      const capDmg = Math.floor((Math.max(0, u.hp) * capPct) / 100);
      const actualDmg =
        godMode && u.isPlayer ? 0 : Math.max(0, Math.min(rawDmg, capDmg));
      const res = applyShieldThenHull(u, actualDmg, { ignoreShield });
      const dealt = res.shieldLost + res.hullDamage;
      totalDamage += dealt;
      const nextAlive = res.nextHp > 0;
      if (!nextAlive && u.alive) {
        killedUnitIds.push(u.id);
      }

      if (dealt > 0) {
        popups.push({
          id: `cap_${skillId}_r${round}_${u.id}`,
          unitId: u.id,
          text: `-${dealt}`,
          tone: 'damage',
        });
      }
      events.push({
        id: `cap_ev_${skillId}_r${round}_${u.id}`,
        round,
        turn: 0,
        actorId: `capital_${activeState.sectorId}`,
        targetId: u.id,
        type: 'damage',
        amount: dealt,
        shieldAbsorbed: res.shieldLost,
        hpDamage: res.hullDamage,
        skillId,
      });

      return {
        ...u,
        hp: res.nextHp,
        shield: res.nextShield,
        alive: nextAlive,
        animState: nextAlive ? u.animState : 'destroyed',
      };
    });

    logs.push({
      id: `cap_log_${skillId}_r${round}_${activeState.sectorId}`,
      round,
      actorName: activeState.capitalName,
      actorSide: activeState.holderSide,
      tag: 'SKILL',
      templateKey: 'log.capitalSkillCast',
      params: {
        capital: activeState.capitalName,
        skill: displayName,
        damage: Math.round(totalDamage),
        targets: hitCount,
      },
    });
    triggeredSkills.push(skillId);
    return true;
  };

  // Skill #19: Thánh Quang Lĩnh Vực (chancePct%, cooldownRounds, pierces shield, cannot be evaded)
  const cooldown19 = getCapitalSkill19CooldownRounds(cfg, isEnhanced);
  const skill19Ready =
    nextState.lastSkill19Round === null ||
    round - nextState.lastSkill19Round > cooldown19;
  const hasAliveEnemyFor19 = nextUnits.some((u) => u.alive && u.side === enemySide);
  if (
    hasAliveEnemyFor19 &&
    skill19Ready &&
    cfg.skill19.chancePct > 0 &&
    rng() * 100 < cfg.skill19.chancePct
  ) {
    const raw19 = getCapitalSkill19RawDamage(nextState, cfg, isEnhanced);
    const didFire19 = applyCapitalAoeSkill(
      'skill19',
      CAPITAL_SKILL_19_NAME_VI,
      raw19,
      true
    );
    if (didFire19) {
      nextState.lastSkill19Round = round;
    }
  }

  // Skill #20: Quang Kiếm lĩnh vực (chancePct + chancePerTier * capitalTier, no cooldown)
  const chance20 = getCapitalSkill20ChancePct(nextState, cfg, isEnhanced);
  const hasAliveEnemyFor20 = nextUnits.some((u) => u.alive && u.side === enemySide);
  if (hasAliveEnemyFor20 && chance20 > 0 && rng() * 100 < chance20) {
    const raw20 = getCapitalSkill20RawDamage(nextState, cfg, isEnhanced);
    applyCapitalAoeSkill('skill20', CAPITAL_SKILL_20_NAME_VI, raw20, false);
  }

  let nextBaseSkills = battle.baseCombatSkills;
  let triggeredBaseSkills: BaseCombatSkillId[] = [];
  if (nextBaseSkills?.active) {
    const bsRes = onBaseCombatSkillsRoundStart(
      {
        units: nextUnits,
        baseCombatSkills: nextBaseSkills,
        round,
      },
      options
    );
    nextUnits = bsRes.units;
    nextBaseSkills = bsRes.baseCombatSkills;
    if (bsRes.logs.length > 0) logs.push(...bsRes.logs);
    if (bsRes.events.length > 0) events.push(...bsRes.events);
    if (bsRes.popups.length > 0) popups.push(...bsRes.popups);
    if (bsRes.killedUnitIds.length > 0) killedUnitIds.push(...bsRes.killedUnitIds);
    triggeredBaseSkills = bsRes.triggeredSkills;
  }

  return {
    fired: triggeredSkills.length > 0 || triggeredBaseSkills.length > 0,
    units: nextUnits,
    capitalDefense: nextState,
    baseCombatSkills: nextBaseSkills,
    logs,
    events,
    popups,
    triggeredSkills,
    triggeredBaseSkills,
    killedUnitIds,
  };
}

export const onCapitalDefenseRoundStart = onRoundStart;
