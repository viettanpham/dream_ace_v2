import { COMBAT_FORMULAS, BALANCE_CONFIG } from '../data/balance';
import { EMPTY_STAT_BLOCK, MECH_CLASSES, STAT_KEYS } from '../data/classes';
import { EQUIPMENT_SLOTS } from '../data/items';
import { getModuleTemplateById } from '../data/modules';
import { getEffectiveItemStats, getGearEquippedInstances } from '../engine/equipment';
import { getUnlockedExtenderCount } from '../engine/extenders';
import { applyPilotBuffsToPassives, getGearPassiveBonuses } from '../engine/skills';
import type {
  AdminConfig,
  DerivedStats,
  GearUnit,
  ItemInstance,
  PilotAccount,
  StatBlock,
  StatKey,
} from '../types/game';

export type GearStatDetailKey =
  | 'hp'
  | 'shield'
  | 'sp'
  | 'atk'
  | 'def'
  | 'speed'
  | 'dodge'
  | 'accuracy'
  | 'critChance'
  | 'critDamage'
  | 'skillPower'
  | 'splash'
  | 'detectStealth';

export type GearStatSourceKind =
  | 'base'
  | 'level'
  | 'points'
  | 'items'
  | 'modules'
  | 'passives'
  | 'buffs'
  | 'statsScale'
  | 'critBase'
  | 'critBonus';

export interface GearStatSourceLine {
  kind: GearStatSourceKind;
  valueText: string;
}

export interface GearStatBreakdownInput {
  gear: GearUnit;
  inventory: ItemInstance[];
  warehouse?: readonly ItemInstance[];
  adminConfig?: AdminConfig | null;
  activeBuffs?: PilotAccount['activeBuffs'] | null;
  stats: StatBlock;
  derived: DerivedStats;
  detectStealth: boolean;
}

function findModuleTemplateForSocket(
  instanceId: string,
  inventory: readonly ItemInstance[],
  warehouse: readonly ItemInstance[] = []
): ReturnType<typeof getModuleTemplateById> {
  const inst =
    inventory.find((it) => it.instanceId === instanceId) ??
    warehouse.find((it) => it.instanceId === instanceId);
  if (!inst || inst.slot !== 'module') return undefined;
  return getModuleTemplateById(inst.templateId);
}

function fmtSigned(n: number, suffix = ''): string {
  const rounded = Number(n.toFixed(2));
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded}${suffix}`;
}

function splitEquipAndModuleStats(
  gear: GearUnit,
  inventory: ItemInstance[],
  adminConfig?: AdminConfig | null,
  warehouse: readonly ItemInstance[] = []
): {
  itemStats: StatBlock;
  moduleStats: StatBlock;
  itemTraits: { accuracyPct: number; critBonusPct: number; splashPct: number; evasionMod: number; detectStealth: boolean };
  moduleTraits: { accuracyPct: number; critBonusPct: number; splashPct: number };
} {
  const itemStats: StatBlock = { ...EMPTY_STAT_BLOCK };
  const moduleStats: StatBlock = { ...EMPTY_STAT_BLOCK };
  const itemTraits = { accuracyPct: 0, critBonusPct: 0, splashPct: 0, evasionMod: 0, detectStealth: false };
  const moduleTraits = { accuracyPct: 0, critBonusPct: 0, splashPct: 0 };

  const equippedMap = getGearEquippedInstances(gear, inventory);
  for (const slot of EQUIPMENT_SLOTS) {
    const inst = equippedMap[slot];
    if (!inst) continue;
    const st = getEffectiveItemStats(inst);
    for (const k of STAT_KEYS) {
      itemStats[k] += st[k];
    }
    const tr = inst.specialTraits;
    if (tr) {
      itemTraits.accuracyPct += tr.accuracyPct ?? 0;
      itemTraits.critBonusPct += tr.critBonusPct ?? 0;
      itemTraits.splashPct += tr.splashPct ?? 0;
      itemTraits.evasionMod += tr.evasionMod ?? 0;
      if (tr.detectStealth) itemTraits.detectStealth = true;
    }
  }

  const unlockedCount = getUnlockedExtenderCount(gear, adminConfig);
  const extenders = gear.extenders ?? [];
  const limit = Math.min(unlockedCount, extenders.length);
  for (let i = 0; i < limit; i++) {
    const modInstanceId = extenders[i];
    if (!modInstanceId) continue;
    const tpl = findModuleTemplateForSocket(modInstanceId, inventory, warehouse);
    if (!tpl) continue;
    if (tpl.family === 'stat') {
      const k = tpl.effectKey as StatKey;
      if (k in moduleStats) moduleStats[k] += tpl.value;
    } else if (tpl.family === 'trait') {
      if (tpl.effectKey === 'accuracyPct') moduleTraits.accuracyPct += tpl.value;
      else if (tpl.effectKey === 'critBonusPct') moduleTraits.critBonusPct += tpl.value;
    }
  }

  return { itemStats, moduleStats, itemTraits, moduleTraits };
}

/**
 * Computes source breakdown lines for a single stat shown in GearStatsBox.
 * Uses only real engine formulas and values; never invents placeholder sources.
 */
export function buildGearStatSourceLines(
  statKey: GearStatDetailKey,
  input: GearStatBreakdownInput | null | undefined
): GearStatSourceLine[] {
  if (!input) {
    if (statKey === 'critDamage') {
      return [
        {
          kind: 'critBase',
          valueText: `${Math.round(COMBAT_FORMULAS.critDamageMultiplier * 100)}%`,
        },
      ];
    }
    return [];
  }

  const { gear, inventory, warehouse = [], adminConfig, activeBuffs, stats, derived } = input;
  const cls = MECH_CLASSES[gear.classId];
  const lvlBonus = Math.max(0, gear.level - 1);
  const lines: GearStatSourceLine[] = [];

  const { itemStats, moduleStats, itemTraits, moduleTraits } = splitEquipAndModuleStats(
    gear,
    inventory,
    adminConfig,
    warehouse
  );
  const rawPassives = getGearPassiveBonuses(gear, adminConfig);
  const combinedPassives = applyPilotBuffsToPassives(rawPassives, activeBuffs, adminConfig);

  const pushCoreStat = (k: StatKey, passivePctDiff: { passive: number; buff: number }) => {
    lines.push({ kind: 'base', valueText: String(cls.baseStats[k]) });
    const nat = Math.floor(lvlBonus * (cls.perPointGain[k] * 0.35));
    if (nat !== 0) lines.push({ kind: 'level', valueText: fmtSigned(nat) });
    const pts = (gear.allocatedPoints[k] || 0) * cls.perPointGain[k];
    if (pts !== 0) lines.push({ kind: 'points', valueText: fmtSigned(pts) });
    const itemVal = itemStats[k] + (k === 'evasion' ? itemTraits.evasionMod : 0);
    if (itemVal !== 0) lines.push({ kind: 'items', valueText: fmtSigned(itemVal) });
    if (moduleStats[k] !== 0) lines.push({ kind: 'modules', valueText: fmtSigned(moduleStats[k]) });
    if (passivePctDiff.passive !== 0) {
      lines.push({ kind: 'passives', valueText: fmtSigned(passivePctDiff.passive * 100, '%') });
    }
    if (passivePctDiff.buff !== 0) {
      lines.push({ kind: 'buffs', valueText: fmtSigned(passivePctDiff.buff * 100, '%') });
    }
  };

  if (statKey === 'hp') {
    lines.push({ kind: 'base', valueText: String(cls.baseHp) });
    const lvHp = lvlBonus * COMBAT_FORMULAS.hpPerLevel;
    if (lvHp !== 0) lines.push({ kind: 'level', valueText: fmtSigned(lvHp) });
    const fromDef = stats.defense * COMBAT_FORMULAS.hpPerDefense;
    if (fromDef !== 0) lines.push({ kind: 'statsScale', valueText: fmtSigned(fromDef) });
    const pHp = rawPassives.maxHpPct ?? 0;
    const bHp = (combinedPassives.maxHpPct ?? 0) - pHp;
    if (pHp !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pHp * 100, '%') });
    if (bHp !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bHp * 100, '%') });
    return lines;
  }

  if (statKey === 'shield') {
    lines.push({ kind: 'base', valueText: String(cls.baseShield) });
    const lvSh = lvlBonus * COMBAT_FORMULAS.shieldPerLevel;
    if (lvSh !== 0) lines.push({ kind: 'level', valueText: fmtSigned(lvSh) });
    const fromSh = stats.shield * COMBAT_FORMULAS.shieldPerShieldStat;
    if (fromSh !== 0) lines.push({ kind: 'statsScale', valueText: fmtSigned(fromSh) });
    const pSh = rawPassives.maxShieldPct ?? 0;
    const bSh = (combinedPassives.maxShieldPct ?? 0) - pSh;
    if (pSh !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pSh * 100, '%') });
    if (bSh !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bSh * 100, '%') });
    return lines;
  }

  if (statKey === 'sp') {
    lines.push({ kind: 'base', valueText: String(cls.baseSp) });
    const lvSp = lvlBonus * COMBAT_FORMULAS.spPerLevel;
    if (lvSp !== 0) lines.push({ kind: 'level', valueText: fmtSigned(lvSp) });
    const fromSp = stats.spirit * COMBAT_FORMULAS.spPerSpirit;
    if (fromSp !== 0) lines.push({ kind: 'statsScale', valueText: fmtSigned(fromSp) });
    const pSp = rawPassives.spMaxPct ?? 0;
    const bSp = (combinedPassives.spMaxPct ?? 0) - pSp;
    if (pSp !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pSp * 100, '%') });
    if (bSp !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bSp * 100, '%') });
    return lines;
  }

  if (statKey === 'atk') {
    const pAtk = rawPassives.attackPct ?? 0;
    const bAtk = (combinedPassives.attackPct ?? 0) - pAtk;
    pushCoreStat('attack', { passive: pAtk, buff: bAtk });
    return lines;
  }

  if (statKey === 'def') {
    const pDef = rawPassives.defPct ?? 0;
    const bDef = (combinedPassives.defPct ?? 0) - pDef;
    pushCoreStat('defense', { passive: pDef, buff: bDef });
    return lines;
  }

  if (statKey === 'speed') {
    lines.push({ kind: 'base', valueText: String(cls.baseSpeed) });
    const fromStats =
      Math.round(
        stats.fuel * COMBAT_FORMULAS.speedFuelWeight +
          stats.evasion * COMBAT_FORMULAS.speedEvasionWeight
      );
    if (fromStats !== 0) lines.push({ kind: 'statsScale', valueText: fmtSigned(fromStats) });
    const pSpdPct = rawPassives.speedPct ?? 0;
    const bSpdPct = (combinedPassives.speedPct ?? 0) - pSpdPct;
    const pSpdFlat = rawPassives.speedFlat ?? 0;
    const bSpdFlat = (combinedPassives.speedFlat ?? 0) - pSpdFlat;
    if (pSpdPct !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pSpdPct * 100, '%') });
    if (pSpdFlat !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pSpdFlat) });
    if (bSpdPct !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bSpdPct * 100, '%') });
    if (bSpdFlat !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bSpdFlat) });
    return lines;
  }

  if (statKey === 'dodge') {
    const baseDodge = Math.round(stats.evasion * COMBAT_FORMULAS.dodgePerEvasion);
    lines.push({ kind: 'statsScale', valueText: `${baseDodge}%` });
    const pDodge = rawPassives.dodgeFlat ?? 0;
    const bDodge = (combinedPassives.dodgeFlat ?? 0) - pDodge;
    if (pDodge !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pDodge, '%') });
    if (bDodge !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bDodge, '%') });
    return lines;
  }

  if (statKey === 'accuracy') {
    if (itemTraits.accuracyPct !== 0) {
      lines.push({
        kind: 'items',
        valueText: fmtSigned(Math.min(BALANCE_CONFIG.maxAccuracyPct, itemTraits.accuracyPct), '%'),
      });
    }
    if (moduleTraits.accuracyPct !== 0) {
      lines.push({
        kind: 'modules',
        valueText: fmtSigned(moduleTraits.accuracyPct, '%'),
      });
    }
    return lines;
  }

  if (statKey === 'critChance') {
    lines.push({ kind: 'base', valueText: `${COMBAT_FORMULAS.baseCritChance}%` });
    const fromEva = Math.round(stats.evasion * COMBAT_FORMULAS.critPerEvasion);
    if (fromEva !== 0) lines.push({ kind: 'statsScale', valueText: fmtSigned(fromEva, '%') });
    if (itemTraits.critBonusPct !== 0) {
      lines.push({ kind: 'items', valueText: fmtSigned(itemTraits.critBonusPct, '%') });
    }
    if (moduleTraits.critBonusPct !== 0) {
      lines.push({ kind: 'modules', valueText: fmtSigned(moduleTraits.critBonusPct, '%') });
    }
    const pCrit = rawPassives.critFlat ?? 0;
    const bCrit = (combinedPassives.critFlat ?? 0) - pCrit;
    if (pCrit !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pCrit, '%') });
    if (bCrit !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bCrit, '%') });
    return lines;
  }

  if (statKey === 'critDamage') {
    const basePct = Math.round(COMBAT_FORMULAS.critDamageMultiplier * 100);
    lines.push({ kind: 'critBase', valueText: `${basePct}%` });
    const pCd = rawPassives.critDamagePct ?? 0;
    const bCd = (combinedPassives.critDamagePct ?? 0) - pCd;
    if (pCd !== 0) lines.push({ kind: 'passives', valueText: fmtSigned(pCd, '%') });
    if (bCd !== 0) lines.push({ kind: 'buffs', valueText: fmtSigned(bCd, '%') });
    const extra = derived.critDamagePct ?? 0;
    if (pCd === 0 && bCd === 0 && extra !== 0) {
      lines.push({ kind: 'critBonus', valueText: fmtSigned(extra, '%') });
    }
    return lines;
  }

  if (statKey === 'skillPower') {
    const fromAtk = Math.round(stats.attack * 0.7);
    const fromSpi = Math.round(stats.spirit * 0.85);
    if (fromAtk !== 0 || fromSpi !== 0) {
      lines.push({ kind: 'statsScale', valueText: String(derived.skillPower) });
    }
    return lines;
  }

  if (statKey === 'splash') {
    if (itemTraits.splashPct !== 0) {
      lines.push({ kind: 'items', valueText: fmtSigned(Math.min(40, itemTraits.splashPct), '%') });
    }
    return lines;
  }

  if (statKey === 'detectStealth') {
    if (itemTraits.detectStealth) {
      lines.push({ kind: 'items', valueText: '+1' });
    }
    return lines;
  }

  return lines;
}
