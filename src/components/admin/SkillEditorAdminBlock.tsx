import {
  Copy,
  Download,
  Lock,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { getEffectiveSkillMaxLevel } from '../../data/balance';
import { getRequiredGearLevelForSkillLevel } from '../../engine/skills';
import { MECH_CLASS_LIST } from '../../data/classes';
import { getCatalog, getCatalogRow } from '../../data/iconCatalog';
import {
  getScaledSkillStats,
  MAX_SKILL_MODS,
  MOD_EFFECT_KINDS,
  PASSIVE_STAT_KEYS,
  sanitizeSkillMods,
  SKILL_MOD_ID_REGEX,
  SKILLS_CATALOG,
  SKILLS_LIST,
  validatePassiveStatEntries,
} from '../../data/skills';
import { STATUS_EFFECTS, getStatusEntry } from '../../data/statusEffects';
import {
  SKILL_EFFECT_SPEC_KINDS,
  validateSkillSpec,
} from '../../engine/skillSpecs';
import {
  getClassName,
  getSkillCategoryLabel,
  getSkillDesc,
  getSkillName,
  getSkillTargetLabel,
  useI18n,
} from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  GearUnit,
  IconCatalogModRow,
  IconCatalogRow,
  MechClassId,
  PassiveStatKey,
  SkillDefinition,
  SkillEffectSpec,
  SkillEffectSpecKind,
  SkillIconKey,
  SkillModDefinition,
  SkillTargetType,
} from '../../types/game';
import { formatSkillRealSummary } from '../../utils/skillDisplay';
import { BottomSheet } from '../BottomSheet';
import { CatalogIcon } from '../CatalogIcon';
import { SkillIcon } from '../SkillIcon';
import { AdminFieldHint } from './AdminFieldHint';

export interface SkillEditorAdminBlockProps {
  onFlash?: (msg: string) => void;
}

interface EffectDraftRow {
  kind: SkillEffectSpecKind;
  target: 'skill' | 'self';
  powerMultiplier: string;
  pctDisplay: string; // percentage 1..100 -> converted to 0.01..1 for spec.pct
  amount: string;
  statusId: string;
  value: string;
  duration: string;
}

interface PassiveDraftRow {
  key: PassiveStatKey;
  perLevel: string;
}

export interface SkillModDraft {
  mode: 'create' | 'edit';
  originalId?: string;
  id: string;
  classScope: MechClassId;
  category: 'normal' | 'passive';
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  iconId: string;
  icon: SkillIconKey;
  unlockLevel: string;
  spCost: string;
  cooldown: string;
  targetType: SkillTargetType;
  effects: EffectDraftRow[];
  passiveStats: PassiveDraftRow[];
  disabled?: boolean;
}

interface PendingImportState {
  validRows: SkillModDefinition[];
  skippedErrors: number;
  collisionIds: string[];
}

const TARGET_TYPES: readonly SkillTargetType[] = [
  'single_enemy',
  'multi_enemy',
  'all_enemies',
  'self',
  'single_ally',
  'all_allies',
];

const VALID_SKILL_ICON_KEYS = new Set<SkillIconKey>([
  'shield',
  'wind',
  'flame',
  'crosshair',
  'target',
  'zap',
  'bomb',
  'battery',
  'ghost',
  'orbit',
  'anchor',
  'fortress',
  'snowflake',
  'shield_off',
  'eye_off',
  'ray',
  'sword',
  'rotate',
  'corner_down_left',
  'gauge',
  'radio',
  'sparkles',
  'skull',
  'heart',
  'radar',
  'bolt',
  'plus_circle',
  'waves',
  'swords',
  'shield_plus',
  'feather',
  'sun',
  'cleanse',
  'star',
  'remove_moderator',
  'explosion',
  'flare',
  'health_cross',
  'security',
  'shield_with_heart',
  'center_focus_strong',
  'air',
  'health_and_safety',
  'add_moderator',
  'shield_moon',
  'healing',
  'verified_user',
  'volunteer_activism',
  'battery_charging_full',
]);

const PASSIVE_KEY_LABELS: Record<
  PassiveStatKey,
  { vi: string; en: string; suffix: string }
> = {
  attackPct: { vi: 'ATK (%)', en: 'ATK (%)', suffix: '%' },
  defPct: { vi: 'DEF (%)', en: 'DEF (%)', suffix: '%' },
  evaPct: { vi: 'EVA (%)', en: 'EVA (%)', suffix: '%' },
  speedFlat: { vi: 'Tốc độ (+)', en: 'Speed (+)', suffix: '' },
  spRegenFlat: { vi: 'Hồi SP/lượt', en: 'SP Regen/t', suffix: ' SP' },
  maxHpPct: { vi: 'Max HP (%)', en: 'Max HP (%)', suffix: '%' },
  maxShieldPct: { vi: 'Max Khiên (%)', en: 'Max Shield (%)', suffix: '%' },
  critFlat: { vi: 'Tỉ lệ Chí mạng (%)', en: 'Crit Chance (%)', suffix: '%' },
  critDamagePct: { vi: 'ST Chí mạng (%)', en: 'Crit DMG (%)', suffix: '%' },
  dodgeFlat: { vi: 'Né tránh (%)', en: 'Dodge (%)', suffix: '%' },
  armorPierceFlat: { vi: 'Xuyên giáp (%)', en: 'Armor Pierce (%)', suffix: '%' },
  healPowerPct: { vi: 'Lực hồi HP (%)', en: 'Heal Power (%)', suffix: '%' },
  shieldPowerPct: { vi: 'Lực hồi Khiên (%)', en: 'Shield Power (%)', suffix: '%' },
  shieldRegenPctAdd: { vi: 'Tự hồi Khiên (%/lượt)', en: 'SHD Regen (%/t)', suffix: '%' },
  hpRegenPctAdd: { vi: 'Tự hồi HP (%/lượt)', en: 'HP Regen (%/t)', suffix: '%' },
  executeDmgPct: { vi: 'ST mục tiêu <30% HP (%)', en: 'Execute DMG <30% (%)', suffix: '%' },
  lastStandDefPct: { vi: 'DEF khi <30% HP (%)', en: 'Last Stand DEF (%)', suffix: '%' },
  healCooldownTurns: { vi: 'Giảm hồi chiêu hồi (lượt)', en: 'Heal CD Reduction', suffix: 't' },
  overhealToShieldPct: { vi: 'HP dư → Khiên (%)', en: 'Overheal → Shield (%)', suffix: '%' },
};

export function isAllyTarget(
  targetType: SkillTargetType,
  effectTarget?: 'skill' | 'self'
): boolean {
  if (effectTarget === 'self') return true;
  return (
    targetType === 'self' ||
    targetType === 'single_ally' ||
    targetType === 'all_allies'
  );
}

export function getAllowedStatusesForTarget(
  targetType: SkillTargetType,
  effectTarget?: 'skill' | 'self'
) {
  const ally = isAllyTarget(targetType, effectTarget);
  return STATUS_EFFECTS.filter((entry) => {
    if (entry.id === 'BOSS_STUN_RESIST' || entry.id === 'BOSS_STUN_RESIST_CD') {
      return false;
    }
    return ally
      ? entry.polarity === 'buff' || entry.polarity === 'neutral'
      : entry.polarity === 'debuff' || entry.polarity === 'neutral';
  });
}

export function getLearnedClassesForSkill(
  gears: Record<MechClassId, GearUnit> | undefined | null,
  skillId: string
): MechClassId[] {
  if (!gears || typeof gears !== 'object') return [];
  const learned: MechClassId[] = [];
  for (const cls of MECH_CLASS_LIST) {
    const g = gears[cls.id];
    if (!g) continue;
    const hasLv = (g.skillLevels?.[skillId] ?? 0) > 0;
    const eqActive = Boolean(g.equippedSkillBar?.includes(skillId));
    const eqPassive = Boolean(g.equippedPassives?.includes(skillId));
    if (hasLv || eqActive || eqPassive) {
      learned.push(cls.id);
    }
  }
  return learned;
}

function getRowSymbolText(row: IconCatalogRow): string {
  if (row.symbol) return row.symbol;
  if (row.layers && row.layers.length > 0) {
    return row.layers.map((l) => l.symbol).join(' + ');
  }
  return '';
}

function mapCatalogRowToSkillIconKey(row: IconCatalogRow | undefined): SkillIconKey {
  if (!row) return 'star';
  const sym = row.symbol ?? row.layers?.[0]?.symbol;
  if (sym && VALID_SKILL_ICON_KEYS.has(sym as SkillIconKey)) {
    return sym as SkillIconKey;
  }
  if (row.group === 'BF') return 'sparkles';
  if (row.group === 'DB' || row.group === 'DT') return 'flame';
  if (row.group === 'CC') return 'snowflake';
  return 'star';
}

function findMatchingCatalogId(
  skillIcon: SkillIconKey,
  catalog: readonly IconCatalogRow[]
): string {
  const bySymbol = catalog.find(
    (r) => r.symbol === skillIcon || r.layers?.some((l) => l.symbol === skillIcon)
  );
  if (bySymbol) return bySymbol.id;
  if (skillIcon === 'heart' || skillIcon === 'plus_circle') return 'SS01';
  if (skillIcon === 'shield' || skillIcon === 'shield_plus') return 'BS02';
  if (skillIcon === 'battery') return 'SS02';
  return catalog[0]?.id ?? 'BS01';
}

function makeUniqueModId(
  baseSlug: string,
  existingMods: readonly SkillModDefinition[]
): string {
  const cleanSlug = baseSlug
    .toLowerCase()
    .replace(/^mod_/, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'custom';
  const existingIds = new Set(existingMods.map((m) => m.id));
  const candidateBase = `mod_${cleanSlug}`;
  if (!existingIds.has(candidateBase) && !SKILLS_CATALOG[candidateBase]) {
    return candidateBase;
  }
  let idx = 2;
  while (
    existingIds.has(`${candidateBase}_${idx}`) ||
    Boolean(SKILLS_CATALOG[`${candidateBase}_${idx}`])
  ) {
    idx += 1;
  }
  return `${candidateBase}_${idx}`;
}

function createDefaultEffectRow(
  kind: SkillEffectSpecKind,
  targetType: SkillTargetType,
  target: 'skill' | 'self' = 'skill'
): EffectDraftRow {
  const allowed = getAllowedStatusesForTarget(targetType, target);
  const firstStatus = allowed[0];
  return {
    kind,
    target,
    powerMultiplier: '1.3',
    pctDisplay: '15',
    amount: '25',
    statusId: firstStatus?.id ?? 'BF02',
    value: String(firstStatus?.defaultValue ?? 0.2),
    duration: String(firstStatus?.durationTurns ?? 2),
  };
}

function specToDraftRow(
  spec: SkillEffectSpec,
  targetType: SkillTargetType
): EffectDraftRow {
  const target: 'skill' | 'self' = spec.target === 'self' ? 'self' : 'skill';
  const allowed = getAllowedStatusesForTarget(targetType, target);
  const statusId =
    spec.statusId && allowed.some((s) => s.id === spec.statusId)
      ? spec.statusId
      : allowed[0]?.id ?? spec.statusId ?? 'BF02';
  const entry = getStatusEntry(statusId);
  return {
    kind: spec.kind,
    target,
    powerMultiplier: String(spec.powerMultiplier ?? 1.3),
    pctDisplay: String(
      typeof spec.pct === 'number' ? Number((spec.pct * 100).toFixed(2)) : 15
    ),
    amount: String(spec.amount ?? spec.value ?? 25),
    statusId,
    value: String(spec.value ?? entry?.defaultValue ?? 0.2),
    duration: String(spec.duration ?? entry?.durationTurns ?? 2),
  };
}

function convertSystemSkillToSpecs(skill: SkillDefinition): SkillEffectSpec[] {
  if (skill.effectKind === 'spec' && Array.isArray(skill.effects) && skill.effects.length > 0) {
    return skill.effects.slice(0, 3).map((e) => ({ ...e }));
  }
  const specs: SkillEffectSpec[] = [];
  if (typeof skill.powerMultiplier === 'number' && skill.powerMultiplier > 0) {
    specs.push({
      kind: 'damage',
      powerMultiplier: Math.max(0.1, Math.min(5, skill.powerMultiplier)),
    });
  }
  switch (skill.effectKind) {
    case 'heal_single':
    case 'heal_field_hot':
    case 'full_recovery_elite':
      specs.push({
        kind: 'heal_hp_pct',
        pct: Math.min(1, Math.max(0.05, skill.buffMagnitude ?? 0.25)),
      });
      break;
    case 'energize_single':
    case 'energize_shield_field':
      if (skill.buffMagnitude) {
        specs.push({
          kind: 'restore_shield_pct',
          pct: Math.min(1, Math.max(0.05, skill.buffMagnitude)),
        });
      }
      if (skill.spAmount) {
        specs.push({
          kind: 'restore_sp',
          amount: Math.min(200, Math.max(1, skill.spAmount)),
        });
      }
      break;
    case 'buff_def':
    case 'team_def_up':
      specs.push({
        kind: 'apply_status',
        statusId: 'BF03',
        value: skill.buffMagnitude ?? 0.25,
        duration: Math.max(1, Math.min(10, skill.duration ?? 3)),
      });
      break;
    case 'buff_eva':
    case 'team_eva_up':
    case 'retreat_back_eva':
      specs.push({
        kind: 'apply_status',
        statusId: 'BF04',
        value: skill.buffMagnitude ?? 0.25,
        duration: Math.max(1, Math.min(10, skill.duration ?? 3)),
      });
      break;
    case 'buff_primary_dmg':
    case 'buff_skill_dmg':
    case 'team_atk_up':
      specs.push({
        kind: 'apply_status',
        statusId: 'BF02',
        value: skill.buffMagnitude ?? 0.25,
        duration: Math.max(1, Math.min(10, skill.duration ?? 3)),
      });
      break;
    case 'buff_speed':
      specs.push({
        kind: 'apply_status',
        statusId: 'BF07',
        value: skill.buffMagnitude ?? 0.2,
        duration: Math.max(1, Math.min(10, skill.duration ?? 2)),
      });
      break;
    case 'attack_slow':
      specs.push({
        kind: 'apply_status',
        statusId: 'DB05',
        value: skill.buffMagnitude ?? 0.25,
        duration: Math.max(1, Math.min(10, skill.duration ?? 2)),
      });
      break;
    case 'attack_shield_break':
      specs.push({
        kind: 'apply_status',
        statusId: 'DB10',
        value: 1,
        duration: Math.max(1, Math.min(10, skill.duration ?? 2)),
      });
      break;
    case 'silence_target':
      specs.push({
        kind: 'apply_status',
        statusId: 'CC04',
        value: 1,
        duration: Math.max(1, Math.min(10, skill.duration ?? 1)),
      });
      break;
    default:
      break;
  }
  if (specs.length === 0) {
    specs.push({ kind: 'damage', powerMultiplier: 1.3 });
  }
  return specs.slice(0, 3);
}

export function cloneSystemSkillToModDraft(
  source: SkillDefinition,
  existingMods: readonly SkillModDefinition[],
  catalog: readonly IconCatalogRow[],
  fallbackClassScope: MechClassId = 'striker'
): SkillModDraft {
  const isModSource = source.registryTag === 'mod';
  const modSrc = isModSource ? (source as SkillModDefinition) : null;
  const classScope: MechClassId =
    source.classScope === 'general' ? fallbackClassScope : source.classScope;
  const category: 'normal' | 'passive' =
    source.category === 'passive' ? 'passive' : 'normal';
  const targetType: SkillTargetType =
    category === 'passive' ? 'self' : source.targetType;
  const iconId =
    modSrc?.iconId && catalog.some((r) => r.id === modSrc.iconId)
      ? modSrc.iconId
      : findMatchingCatalogId(source.icon, catalog);
  const iconRow = catalog.find((r) => r.id === iconId);
  const id = makeUniqueModId(source.id, existingMods);
  const nameVi = modSrc ? `${modSrc.nameVi} (Mod)` : `${getSkillName('vi', source.id)} (Mod)`;
  const nameEn = modSrc ? `${modSrc.nameEn} (Mod)` : `${getSkillName('en', source.id)} (Mod)`;
  const descVi = modSrc ? modSrc.descVi : getSkillDesc('vi', source.id);
  const descEn = modSrc ? modSrc.descEn : getSkillDesc('en', source.id);

  if (category === 'passive') {
    const passiveRows: PassiveDraftRow[] =
      Array.isArray(source.passiveStats) && source.passiveStats.length > 0
        ? source.passiveStats.slice(0, 2).map((p) => ({
            key: p.key,
            perLevel: String(p.perLevel),
          }))
        : [{ key: 'attackPct', perLevel: '3' }];
    return {
      mode: 'create',
      id,
      classScope,
      category: 'passive',
      nameVi,
      nameEn,
      descVi,
      descEn,
      iconId,
      icon: mapCatalogRowToSkillIconKey(iconRow),
      unlockLevel: String(Math.max(1, Math.min(100, Math.round(source.unlockLevel)))),
      spCost: '0',
      cooldown: '0',
      targetType: 'self',
      effects: [createDefaultEffectRow('damage', 'single_enemy')],
      passiveStats: passiveRows,
    };
  }

  const convertedSpecs = convertSystemSkillToSpecs(source);
  return {
    mode: 'create',
    id,
    classScope,
    category: 'normal',
    nameVi,
    nameEn,
    descVi,
    descEn,
    iconId,
    icon: mapCatalogRowToSkillIconKey(iconRow),
    unlockLevel: String(Math.max(1, Math.min(100, Math.round(source.unlockLevel)))),
    spCost: String(Math.max(0, Math.min(200, Math.round(source.spCost)))),
    cooldown: String(Math.max(0, Math.min(10, Math.round(source.cooldown)))),
    targetType,
    effects: convertedSpecs.map((s) => specToDraftRow(s, targetType)),
    passiveStats: [{ key: 'attackPct', perLevel: '3' }],
  };
}

function modToDraft(mod: SkillModDefinition): SkillModDraft {
  const isPassive = mod.category === 'passive';
  return {
    mode: 'edit',
    originalId: mod.id,
    id: mod.id,
    classScope: mod.classScope === 'general' ? 'striker' : mod.classScope,
    category: isPassive ? 'passive' : 'normal',
    nameVi: mod.nameVi,
    nameEn: mod.nameEn,
    descVi: mod.descVi,
    descEn: mod.descEn,
    iconId: mod.iconId,
    icon: mod.icon,
    unlockLevel: String(mod.unlockLevel),
    spCost: String(mod.spCost),
    cooldown: String(mod.cooldown),
    targetType: isPassive ? 'self' : mod.targetType,
    effects:
      !isPassive && Array.isArray(mod.effects) && mod.effects.length > 0
        ? mod.effects.slice(0, 3).map((s) => specToDraftRow(s, mod.targetType))
        : [createDefaultEffectRow('damage', isPassive ? 'single_enemy' : mod.targetType)],
    passiveStats:
      isPassive && Array.isArray(mod.passiveStats) && mod.passiveStats.length > 0
        ? mod.passiveStats.slice(0, 2).map((p) => ({
            key: p.key,
            perLevel: String(p.perLevel),
          }))
        : [{ key: 'attackPct', perLevel: '3' }],
    disabled: mod.disabled,
  };
}

function createBlankDraft(
  existingMods: readonly SkillModDefinition[],
  catalog: readonly IconCatalogRow[]
): SkillModDraft {
  const iconRow = catalog.find((r) => r.id === 'BS01') ?? catalog[0];
  return {
    mode: 'create',
    id: makeUniqueModId('custom_skill', existingMods),
    classScope: 'striker',
    category: 'normal',
    nameVi: 'Kỹ năng tùy chỉnh',
    nameEn: 'Custom Skill',
    descVi: 'Kỹ năng mod tạo từ Admin CP.',
    descEn: 'Custom mod skill created in Admin CP.',
    iconId: iconRow?.id ?? 'BS01',
    icon: mapCatalogRowToSkillIconKey(iconRow),
    unlockLevel: '1',
    spCost: '15',
    cooldown: '2',
    targetType: 'single_enemy',
    effects: [createDefaultEffectRow('damage', 'single_enemy')],
    passiveStats: [{ key: 'attackPct', perLevel: '3' }],
  };
}

function parseStrictNumber(raw: string): number {
  if (typeof raw !== 'string' || raw.trim().length === 0) return Number.NaN;
  return Number(raw);
}

function draftRowToSpec(row: EffectDraftRow): SkillEffectSpec {
  const base: SkillEffectSpec = {
    kind: row.kind,
    target: row.target,
  };
  switch (row.kind) {
    case 'damage':
      return {
        ...base,
        powerMultiplier: parseStrictNumber(row.powerMultiplier),
      };
    case 'heal_hp_pct':
    case 'restore_shield_pct': {
      const pctNum = parseStrictNumber(row.pctDisplay);
      return {
        ...base,
        pct: Number.isFinite(pctNum) ? pctNum / 100 : Number.NaN,
      };
    }
    case 'restore_sp':
      return {
        ...base,
        amount: parseStrictNumber(row.amount),
      };
    case 'apply_status':
      return {
        ...base,
        statusId: row.statusId,
        value: parseStrictNumber(row.value),
        duration: parseStrictNumber(row.duration),
      };
  }
}

export interface DraftValidationResult {
  errors: string[];
  builtMod: SkillModDefinition | null;
}

export function validateModDraft(
  draft: SkillModDraft,
  existingMods: readonly SkillModDefinition[],
  iconCatalogMods?: readonly IconCatalogModRow[] | null
): DraftValidationResult {
  const errors: string[] = [];

  if (draft.mode === 'create' && existingMods.length >= MAX_SKILL_MODS) {
    errors.push(`max_mods_${MAX_SKILL_MODS}`);
  }

  const trimmedId = draft.id.trim();
  if (!SKILL_MOD_ID_REGEX.test(trimmedId)) {
    errors.push('id_format');
  } else if (SKILLS_CATALOG[trimmedId]) {
    errors.push('id_clash_sys');
  } else if (
    existingMods.some(
      (m) => m.id === trimmedId && (draft.mode === 'create' || m.id !== draft.originalId)
    )
  ) {
    errors.push('id_duplicate');
  }

  if (
    !draft.nameVi.trim() ||
    !draft.nameEn.trim() ||
    !draft.descVi.trim() ||
    !draft.descEn.trim()
  ) {
    errors.push('name_desc_required');
  }

  if (!draft.iconId.trim() || !getCatalogRow(draft.iconId.trim(), iconCatalogMods)) {
    errors.push('icon_invalid');
  }

  const unlockLevel = parseStrictNumber(draft.unlockLevel);
  if (!Number.isFinite(unlockLevel) || unlockLevel < 1 || unlockLevel > 100) {
    errors.push('unlock_level_range');
  }

  const isPassive = draft.category === 'passive';
  const spCost = isPassive ? 0 : parseStrictNumber(draft.spCost);
  const cooldown = isPassive ? 0 : parseStrictNumber(draft.cooldown);
  if (!isPassive && (!Number.isFinite(spCost) || spCost < 0 || spCost > 200)) {
    errors.push('sp_cost_range');
  }
  if (!isPassive && (!Number.isFinite(cooldown) || cooldown < 0 || cooldown > 10)) {
    errors.push('cooldown_range');
  }

  if (isPassive) {
    const passiveStats = draft.passiveStats.map((p) => ({
      key: p.key,
      perLevel: parseStrictNumber(p.perLevel),
    }));
    const passiveErrs = validatePassiveStatEntries({
      category: 'passive',
      passiveStats,
    });
    for (const err of passiveErrs) {
      errors.push(`passive:${err}`);
    }
    if (errors.length > 0) return { errors, builtMod: null };

    const candidate: SkillModDefinition = {
      id: trimmedId,
      classScope: draft.classScope,
      category: 'passive',
      icon: draft.icon,
      iconId: draft.iconId.trim(),
      nameVi: draft.nameVi.trim(),
      nameEn: draft.nameEn.trim(),
      descVi: draft.descVi.trim(),
      descEn: draft.descEn.trim(),
      unlockLevel: Math.round(unlockLevel),
      spCost: 0,
      cooldown: 0,
      targetType: 'self',
      effectKind: 'passive_stat',
      passiveStats,
      ...(draft.disabled ? { disabled: true } : {}),
      registryTag: 'mod',
    };
    const [sanitized] = sanitizeSkillMods([candidate], iconCatalogMods);
    if (!sanitized) {
      errors.push('sanitize_failed');
      return { errors, builtMod: null };
    }
    return { errors, builtMod: sanitized };
  }

  const specs = draft.effects.map(draftRowToSpec);
  if (specs.length < 1 || specs.length > 3) {
    errors.push('spec:effects_length_1_to_3_required');
  } else {
    specs.forEach((spec, idx) => {
      const subErrs = validateSkillSpec(spec);
      for (const e of subErrs) {
        errors.push(`spec:${idx + 1}:${e}`);
      }
    });
  }

  if (errors.length > 0) return { errors, builtMod: null };

  const candidate: SkillModDefinition = {
    id: trimmedId,
    classScope: draft.classScope,
    category: 'normal',
    icon: draft.icon,
    iconId: draft.iconId.trim(),
    nameVi: draft.nameVi.trim(),
    nameEn: draft.nameEn.trim(),
    descVi: draft.descVi.trim(),
    descEn: draft.descEn.trim(),
    unlockLevel: Math.round(unlockLevel),
    spCost: Math.round(spCost),
    cooldown: Math.round(cooldown),
    targetType: draft.targetType,
    effectKind: 'spec',
    effects: specs,
    ...(draft.disabled ? { disabled: true } : {}),
    registryTag: 'mod',
  };

  if (!MOD_EFFECT_KINDS.includes(candidate.effectKind)) {
    errors.push('effect_kind_disallowed');
    return { errors, builtMod: null };
  }

  const [sanitized] = sanitizeSkillMods([candidate], iconCatalogMods);
  if (!sanitized) {
    errors.push('sanitize_failed');
    return { errors, builtMod: null };
  }
  return { errors, builtMod: sanitized };
}

function buildPreviewSkill(draft: SkillModDraft): SkillModDefinition {
  const isPassive = draft.category === 'passive';
  const unlockRaw = parseStrictNumber(draft.unlockLevel);
  const spRaw = parseStrictNumber(draft.spCost);
  const cdRaw = parseStrictNumber(draft.cooldown);
  const unlockLevel = Number.isFinite(unlockRaw)
    ? Math.max(1, Math.min(100, Math.round(unlockRaw)))
    : 1;
  const spCost =
    !isPassive && Number.isFinite(spRaw)
      ? Math.max(0, Math.min(200, Math.round(spRaw)))
      : 0;
  const cooldown =
    !isPassive && Number.isFinite(cdRaw)
      ? Math.max(0, Math.min(10, Math.round(cdRaw)))
      : 0;

  if (isPassive) {
    return {
      id: draft.id.trim() || 'mod_preview',
      classScope: draft.classScope,
      category: 'passive',
      icon: draft.icon,
      iconId: draft.iconId || 'BS01',
      nameVi: draft.nameVi.trim() || 'Preview',
      nameEn: draft.nameEn.trim() || 'Preview',
      descVi: draft.descVi.trim() || '—',
      descEn: draft.descEn.trim() || '—',
      unlockLevel,
      spCost: 0,
      cooldown: 0,
      targetType: 'self',
      effectKind: 'passive_stat',
      passiveStats: draft.passiveStats.map((p) => {
        const val = parseStrictNumber(p.perLevel);
        return {
          key: p.key,
          perLevel: Number.isFinite(val) && val > 0 ? val : 1,
        };
      }),
      registryTag: 'mod',
    };
  }

  const safeSpecs: SkillEffectSpec[] = draft.effects.map((row) => {
    if (row.kind === 'damage') {
      const p = parseStrictNumber(row.powerMultiplier);
      return {
        kind: 'damage',
        target: row.target,
        powerMultiplier: Number.isFinite(p) && p > 0 ? p : 1,
      };
    }
    if (row.kind === 'heal_hp_pct' || row.kind === 'restore_shield_pct') {
      const p = parseStrictNumber(row.pctDisplay);
      return {
        kind: row.kind,
        target: row.target,
        pct: Number.isFinite(p) && p > 0 ? p / 100 : 0.1,
      };
    }
    if (row.kind === 'restore_sp') {
      const amt = parseStrictNumber(row.amount);
      return {
        kind: 'restore_sp',
        target: row.target,
        amount: Number.isFinite(amt) && amt > 0 ? amt : 10,
      };
    }
    const v = parseStrictNumber(row.value);
    const d = parseStrictNumber(row.duration);
    return {
      kind: 'apply_status',
      target: row.target,
      statusId: row.statusId,
      value: Number.isFinite(v) && v >= 0 ? v : 0.1,
      duration: Number.isFinite(d) && d >= 1 ? Math.round(d) : 1,
    };
  });

  return {
    id: draft.id.trim() || 'mod_preview',
    classScope: draft.classScope,
    category: 'normal',
    icon: draft.icon,
    iconId: draft.iconId || 'BS01',
    nameVi: draft.nameVi.trim() || 'Preview',
    nameEn: draft.nameEn.trim() || 'Preview',
    descVi: draft.descVi.trim() || '—',
    descEn: draft.descEn.trim() || '—',
    unlockLevel,
    spCost,
    cooldown,
    targetType: draft.targetType,
    effectKind: 'spec',
    effects: safeSpecs,
    registryTag: 'mod',
  };
}

export function parseSkillModsImport(
  rawText: string,
  existingMods: readonly SkillModDefinition[],
  iconCatalogMods?: readonly IconCatalogModRow[] | null
): {
  ok: boolean;
  validRows: SkillModDefinition[];
  skippedErrors: number;
  collisionIds: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, validRows: [], skippedErrors: 0, collisionIds: [] };
  }

  const rawArray = Array.isArray(parsed)
    ? parsed
    : parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as { skillMods?: unknown }).skillMods)
    ? (parsed as { skillMods: unknown[] }).skillMods
    : null;

  if (!rawArray) {
    return { ok: false, validRows: [], skippedErrors: 0, collisionIds: [] };
  }

  const warnSpy = console.warn;
  console.warn = () => {};
  const validRows: SkillModDefinition[] = [];
  const seenImportedIds = new Set<string>();
  let skippedErrors = 0;

  try {
    for (const item of rawArray) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        skippedErrors += 1;
        continue;
      }
      const [sanitized] = sanitizeSkillMods([item], iconCatalogMods);
      if (!sanitized || seenImportedIds.has(sanitized.id)) {
        skippedErrors += 1;
        continue;
      }
      seenImportedIds.add(sanitized.id);
      validRows.push(sanitized);
    }
  } finally {
    console.warn = warnSpy;
  }

  const existingIds = new Set(existingMods.map((m) => m.id));
  const collisionIds = validRows
    .filter((r) => existingIds.has(r.id))
    .map((r) => r.id);

  return { ok: true, validRows, skippedErrors, collisionIds };
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'));
    reader.readAsText(file);
  });
}

export function SkillEditorAdminBlock({ onFlash }: SkillEditorAdminBlockProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const pilot = useGameStore((s) => s.pilot);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const mods = useMemo<SkillModDefinition[]>(
    () => (Array.isArray(adminConfig.skillMods) ? adminConfig.skillMods : []),
    [adminConfig.skillMods]
  );
  const catalog = useMemo(
    () => getCatalog(adminConfig.iconCatalogMods),
    [adminConfig.iconCatalogMods]
  );
  const maxSkillLevel = getEffectiveSkillMaxLevel(adminConfig);

  const [draft, setDraft] = useState<SkillModDraft | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState('');
  const [sysSearch, setSysSearch] = useState('');
  const [sysClassFilter, setSysClassFilter] = useState<string>('all');
  const [sysCategoryFilter, setSysCategoryFilter] = useState<string>('all');
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const validation = useMemo(
    () =>
      draft
        ? validateModDraft(draft, mods, adminConfig.iconCatalogMods)
        : { errors: [], builtMod: null },
    [draft, mods, adminConfig.iconCatalogMods]
  );

  const previewSkill = useMemo(
    () => (draft ? buildPreviewSkill(draft) : null),
    [draft]
  );

  const filteredCatalog = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((row) => {
      const sym = getRowSymbolText(row).toLowerCase();
      return (
        row.id.toLowerCase().includes(q) ||
        row.nameVi.toLowerCase().includes(q) ||
        sym.includes(q)
      );
    });
  }, [catalog, iconSearch]);

  const filteredSysSkills = useMemo(() => {
    const q = sysSearch.trim().toLowerCase();
    return SKILLS_LIST.filter((skill) => {
      if (sysClassFilter !== 'all' && skill.classScope !== sysClassFilter) {
        return false;
      }
      if (sysCategoryFilter === 'passive' && skill.category !== 'passive') {
        return false;
      }
      if (sysCategoryFilter === 'active' && skill.category === 'passive') {
        return false;
      }
      if (!q) return true;
      const nameVi = getSkillName('vi', skill.id).toLowerCase();
      const nameEn = getSkillName('en', skill.id).toLowerCase();
      return (
        skill.id.toLowerCase().includes(q) ||
        nameVi.includes(q) ||
        nameEn.includes(q)
      );
    });
  }, [sysSearch, sysClassFilter, sysCategoryFilter]);

  const openDraft = (next: SkillModDraft) => {
    setDraft(next);
    setIconPickerOpen(false);
    setIconSearch('');
  };

  const closeDraft = () => {
    setDraft(null);
    setIconPickerOpen(false);
  };

  const handleSaveDraft = () => {
    if (!draft || !validation.builtMod || validation.errors.length > 0) return;
    const saved = validation.builtMod;
    const nextMods =
      draft.mode === 'edit' && draft.originalId
        ? mods.map((m) => (m.id === draft.originalId ? saved : m))
        : [...mods, saved];
    adminUpdateConfig({ skillMods: nextMods });
    onFlash?.(t('admin.skillEditor.savedFlash', { id: saved.id }));
    closeDraft();
  };

  const handleToggleMod = (modId: string) => {
    const nextMods = mods.map((m) =>
      m.id === modId ? { ...m, disabled: !m.disabled ? true : undefined } : m
    );
    adminUpdateConfig({ skillMods: nextMods });
  };

  const handleDeleteMod = (modId: string) => {
    if (getLearnedClassesForSkill(pilot?.gears, modId).length > 0) return;
    const nextMods = mods.filter((m) => m.id !== modId);
    adminUpdateConfig({ skillMods: nextMods });
    if (draft?.originalId === modId) {
      closeDraft();
    }
    onFlash?.(t('admin.skillEditor.deletedFlash', { id: modId }));
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { schemaVersion: 1, skillMods: mods },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skill-mods.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const applyImportedRows = (
    rowsToMerge: SkillModDefinition[],
    overwrite: boolean,
    skippedErrors: number
  ) => {
    const existingById = new Map(mods.map((m) => [m.id, m]));
    let added = 0;
    let skipped = skippedErrors;

    for (const row of rowsToMerge) {
      const collides = existingById.has(row.id);
      if (collides && !overwrite) {
        skipped += 1;
        continue;
      }
      existingById.set(row.id, row);
      added += 1;
    }

    const merged = sanitizeSkillMods(
      Array.from(existingById.values()),
      adminConfig.iconCatalogMods
    );
    adminUpdateConfig({ skillMods: merged });
    setImportBanner(
      t('admin.skillEditor.importSummary', {
        added,
        skipped,
      })
    );
    setPendingImport(null);
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = parseSkillModsImport(
        text,
        mods,
        adminConfig.iconCatalogMods
      );
      if (!parsed.ok) {
        setImportBanner(t('admin.skillEditor.importInvalidJson'));
        setPendingImport(null);
        return;
      }
      if (parsed.collisionIds.length > 0) {
        setPendingImport({
          validRows: parsed.validRows,
          skippedErrors: parsed.skippedErrors,
          collisionIds: parsed.collisionIds,
        });
        return;
      }
      applyImportedRows(parsed.validRows, false, parsed.skippedErrors);
    } catch {
      setImportBanner(t('admin.skillEditor.importInvalidJson'));
      setPendingImport(null);
    }
  };

  const formatErrorLabel = (code: string): string => {
    if (code.startsWith('max_mods_')) {
      return t('admin.skillEditor.err.maxMods', { max: MAX_SKILL_MODS });
    }
    if (code === 'id_format') return t('admin.skillEditor.err.idFormat');
    if (code === 'id_clash_sys') return t('admin.skillEditor.err.idClashSys');
    if (code === 'id_duplicate') return t('admin.skillEditor.err.idDuplicate');
    if (code === 'name_desc_required') return t('admin.skillEditor.err.nameRequired');
    if (code === 'icon_invalid') return t('admin.skillEditor.err.iconInvalid');
    if (code === 'unlock_level_range') return t('admin.skillEditor.err.unlockLevel');
    if (code === 'sp_cost_range') return t('admin.skillEditor.err.spCost');
    if (code === 'cooldown_range') return t('admin.skillEditor.err.cooldown');
    if (code.startsWith('spec:')) {
      const [, idx, sub] = code.split(':');
      return t('admin.skillEditor.err.spec', {
        idx: idx ?? '1',
        code: sub ?? code,
      });
    }
    if (code.startsWith('passive:')) {
      const [, sub] = code.split(':');
      return t('admin.skillEditor.err.passive', {
        idx: '1',
        code: sub ?? code,
      });
    }
    return code;
  };

  const handleDraftCategoryChange = (nextCategory: 'normal' | 'passive') => {
    setDraft((prev) => {
      if (!prev || prev.category === nextCategory) return prev;
      return {
        ...prev,
        category: nextCategory,
        spCost: nextCategory === 'passive' ? '0' : prev.spCost === '0' ? '15' : prev.spCost,
        cooldown: nextCategory === 'passive' ? '0' : prev.cooldown,
        targetType: nextCategory === 'passive' ? 'self' : prev.targetType === 'self' ? 'single_enemy' : prev.targetType,
      };
    });
  };

  const handleDraftTargetTypeChange = (nextTarget: SkillTargetType) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextEffects = prev.effects.map((eff) => {
        if (eff.kind !== 'apply_status') return eff;
        const allowed = getAllowedStatusesForTarget(nextTarget, eff.target);
        if (allowed.some((s) => s.id === eff.statusId)) return eff;
        const fallback = allowed[0];
        return {
          ...eff,
          statusId: fallback?.id ?? '',
          value: fallback ? String(fallback.defaultValue) : eff.value,
          duration: fallback ? String(fallback.durationTurns) : eff.duration,
        };
      });
      return { ...prev, targetType: nextTarget, effects: nextEffects };
    });
  };

  const renderFormAndPreview = () => {
    if (!draft || !previewSkill) return null;

    const unlockLvNum = Math.max(
      1,
      Math.min(100, Math.round(parseStrictNumber(draft.unlockLevel) || 1))
    );
    const reqMaxGearLv = getRequiredGearLevelForSkillLevel(
      previewSkill,
      maxSkillLevel,
      maxSkillLevel
    );
    const spCostNum = Math.max(
      0,
      Math.min(200, Math.round(parseStrictNumber(draft.spCost) || 0))
    );
    const cooldownNum = Math.max(
      0,
      Math.min(10, Math.round(parseStrictNumber(draft.cooldown) || 0))
    );
    const selectedIconRow =
      getCatalogRow(draft.iconId, adminConfig.iconCatalogMods) ?? null;

    const previewLv1 = formatSkillRealSummary(
      previewSkill,
      1,
      lang,
      adminConfig,
      previewSkill.spCost,
      previewSkill.cooldown
    );
    const previewLv5 = formatSkillRealSummary(
      previewSkill,
      5,
      lang,
      adminConfig,
      previewSkill.spCost,
      previewSkill.cooldown
    );
    const previewLvMax = formatSkillRealSummary(
      previewSkill,
      maxSkillLevel,
      lang,
      adminConfig,
      previewSkill.spCost,
      previewSkill.cooldown
    );

    const isPassive = draft.category === 'passive';

    return (
      <div
        data-testid="admin-skill-editor-form"
        className="rounded-lg border border-amber-500/40 bg-[#0A101B] p-3 space-y-3 min-w-0 max-w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="text-xs font-bold text-amber-300">
            {draft.mode === 'edit'
              ? t('admin.skillEditor.formEditTitle', { id: draft.originalId ?? draft.id })
              : t('admin.skillEditor.formCreateTitle')}
          </div>
          {!isMobile && (
            <button
              type="button"
              onClick={closeDraft}
              className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 cursor-pointer"
            >
              {t('admin.skillEditor.cancelBtn')}
            </button>
          )}
        </div>

        {/* Identity & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldId')}
            </span>
            <input
              type="text"
              data-testid="admin-skill-editor-id"
              disabled={draft.mode === 'edit'}
              value={draft.id}
              onChange={(e) => setDraft({ ...draft, id: e.target.value })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono disabled:opacity-60"
            />
            <AdminFieldHint
              testId="admin-hint-skill-editor-id"
              text={t('admin.hint.skill-editor.id')}
            />
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldClass')}
            </span>
            <select
              data-testid="admin-skill-editor-class"
              value={draft.classScope}
              onChange={(e) =>
                setDraft({ ...draft, classScope: e.target.value as MechClassId })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              {MECH_CLASS_LIST.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {getClassName(lang, cls.id)}
                </option>
              ))}
            </select>
            <AdminFieldHint
              testId="admin-hint-skill-editor-classScope"
              text={t('admin.hint.skill-editor.classScope')}
            />
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldCategory')}
            </span>
            <select
              data-testid="admin-skill-editor-category"
              value={draft.category}
              onChange={(e) =>
                handleDraftCategoryChange(
                  e.target.value === 'passive' ? 'passive' : 'normal'
                )
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              <option value="normal">{t('admin.skillEditor.categoryActive')}</option>
              <option value="passive">{t('admin.skillEditor.categoryPassive')}</option>
            </select>
            <AdminFieldHint
              testId="admin-hint-skill-editor-category"
              text={t('admin.hint.skill-editor.category')}
            />
          </label>
        </div>

        {/* VI / EN names & descriptions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldNameVi')}
            </span>
            <input
              type="text"
              data-testid="admin-skill-editor-name-vi"
              value={draft.nameVi}
              onChange={(e) => setDraft({ ...draft, nameVi: e.target.value })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            />
            <AdminFieldHint
              testId="admin-hint-skill-editor-nameVi"
              text={t('admin.hint.skill-editor.nameVi')}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldNameEn')}
            </span>
            <input
              type="text"
              data-testid="admin-skill-editor-name-en"
              value={draft.nameEn}
              onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            />
            <AdminFieldHint
              testId="admin-hint-skill-editor-nameEn"
              text={t('admin.hint.skill-editor.nameEn')}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldDescVi')}
            </span>
            <input
              type="text"
              data-testid="admin-skill-editor-desc-vi"
              value={draft.descVi}
              onChange={(e) => setDraft({ ...draft, descVi: e.target.value })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            />
            <AdminFieldHint
              testId="admin-hint-skill-editor-descVi"
              text={t('admin.hint.skill-editor.descVi')}
            />
          </label>
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldDescEn')}
            </span>
            <input
              type="text"
              data-testid="admin-skill-editor-desc-en"
              value={draft.descEn}
              onChange={(e) => setDraft({ ...draft, descEn: e.target.value })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            />
            <AdminFieldHint
              testId="admin-hint-skill-editor-descEn"
              text={t('admin.hint.skill-editor.descEn')}
            />
          </label>
        </div>

        {/* Icon Picker */}
        <div className="space-y-2 rounded border border-slate-800 bg-slate-950/60 p-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CatalogIcon
                row={selectedIconRow}
                size="sm"
                showBadges={false}
                showArrowBadge={false}
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-200 truncate">
                  {t('admin.skillEditor.fieldIcon')}: {draft.iconId}
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">
                  {selectedIconRow
                    ? `${selectedIconRow.nameVi} · ${getRowSymbolText(selectedIconRow)}`
                    : draft.iconId}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="admin-skill-editor-icon-toggle"
              onClick={() => setIconPickerOpen((prev) => !prev)}
              className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-sky-300 cursor-pointer shrink-0"
            >
              {t('admin.skillEditor.iconPickerToggle')}
            </button>
          </div>

          {iconPickerOpen && (
            <div
              data-testid="admin-skill-editor-icon-picker"
              className="space-y-2 pt-1.5 border-t border-slate-800"
            >
              <label className="relative block">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="admin-skill-editor-icon-search"
                  value={iconSearch}
                  onChange={(e) => setIconSearch(e.target.value)}
                  placeholder={t('admin.skillEditor.iconSearchPlaceholder')}
                  className="w-full h-8 pl-8 pr-2 rounded border border-slate-700 bg-slate-900 text-xs"
                />
              </label>
              <AdminFieldHint
                testId="admin-hint-skill-editor-iconSearch"
                text={t('admin.hint.skill-editor.iconSearch')}
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {filteredCatalog.slice(0, 24).map((row) => {
                  const selected = row.id === draft.iconId;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      data-testid={`admin-skill-editor-icon-${row.id}`}
                      onClick={() => {
                        setDraft({
                          ...draft,
                          iconId: row.id,
                          icon: mapCatalogRowToSkillIconKey(row),
                        });
                        setIconPickerOpen(false);
                      }}
                      className={`p-1.5 rounded border text-left flex items-center gap-2 min-w-0 cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                          : 'border-slate-800 bg-slate-900 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <CatalogIcon
                        row={row}
                        size="xs"
                        showBadges={false}
                        showArrowBadge={false}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold truncate">
                          {row.id} · {row.nameVi}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate">
                          {getRowSymbolText(row)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Numeric base fields (with 1-line desc + LIVE example) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-400 block">
              {t('admin.skillEditor.fieldUnlockLevel')}
            </span>
            <input
              type="number"
              data-testid="admin-skill-editor-unlock-level"
              min={1}
              max={100}
              step={1}
              value={draft.unlockLevel}
              onChange={(e) =>
                setDraft({ ...draft, unlockLevel: e.target.value })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <span className="text-[10px] text-slate-500 block">
              {t('admin.skillEditor.fieldUnlockLevelDesc')}
            </span>
            <span
              data-testid="admin-skill-editor-unlock-level-ex"
              className="text-[10px] text-emerald-300/90 font-mono-nums block"
            >
              {t('admin.skillEditor.fieldUnlockLevelEx', {
                lv: unlockLvNum,
                max: maxSkillLevel,
                reqMax: reqMaxGearLv,
              })}
            </span>
          </label>

          {!isPassive && (
            <>
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-400 block">
                  {t('admin.skillEditor.fieldTargetType')}
                </span>
                <select
                  data-testid="admin-skill-editor-target-type"
                  value={draft.targetType}
                  onChange={(e) =>
                    handleDraftTargetTypeChange(
                      e.target.value as SkillTargetType
                    )
                  }
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                >
                  {TARGET_TYPES.map((tt) => (
                    <option key={tt} value={tt}>
                      {getSkillTargetLabel(lang, tt)}
                    </option>
                  ))}
                </select>
                <AdminFieldHint
                  testId="admin-hint-skill-editor-targetType"
                  text={t('admin.hint.skill-editor.targetType')}
                />
              </label>

              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-400 block">
                  {t('admin.skillEditor.fieldSpCost')}
                </span>
                <input
                  type="number"
                  data-testid="admin-skill-editor-sp-cost"
                  min={0}
                  max={200}
                  step={1}
                  value={draft.spCost}
                  onChange={(e) =>
                    setDraft({ ...draft, spCost: e.target.value })
                  }
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <span className="text-[10px] text-slate-500 block">
                  {t('admin.skillEditor.fieldSpCostDesc')}
                </span>
                <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                  {spCostNum <= 0
                    ? t('admin.skillEditor.fieldSpCostExZero')
                    : t('admin.skillEditor.fieldSpCostEx', {
                        uses: Math.floor(100 / spCostNum),
                      })}
                </span>
              </label>

              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-400 block">
                  {t('admin.skillEditor.fieldCooldown')}
                </span>
                <input
                  type="number"
                  data-testid="admin-skill-editor-cooldown"
                  min={0}
                  max={10}
                  step={1}
                  value={draft.cooldown}
                  onChange={(e) =>
                    setDraft({ ...draft, cooldown: e.target.value })
                  }
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <span className="text-[10px] text-slate-500 block">
                  {t('admin.skillEditor.fieldCooldownDesc')}
                </span>
                <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                  {cooldownNum <= 0
                    ? t('admin.skillEditor.fieldCooldownExZero')
                    : t('admin.skillEditor.fieldCooldownEx', {
                        readyTurn: 1 + cooldownNum + 1,
                      })}
                </span>
              </label>
            </>
          )}
        </div>

        {/* Active Effect Rows (spec, 1..3) */}
        {!isPassive ? (
          <div className="space-y-2 rounded border border-slate-800 bg-slate-950/60 p-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-sky-300">
                {t('admin.skillEditor.effectsTitle', {
                  count: draft.effects.length,
                })}
              </span>
              <button
                type="button"
                data-testid="admin-skill-editor-add-effect"
                disabled={draft.effects.length >= 3}
                onClick={() =>
                  setDraft({
                    ...draft,
                    effects: [
                      ...draft.effects,
                      createDefaultEffectRow('damage', draft.targetType),
                    ],
                  })
                }
                className="h-7 px-2.5 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-[11px] font-semibold text-sky-200 cursor-pointer"
              >
                {t('admin.skillEditor.addEffectBtn')}
              </button>
            </div>

            {draft.effects.map((eff, idx) => {
              const allowedStatuses = getAllowedStatusesForTarget(
                draft.targetType,
                eff.target
              );
              const scaledLv1 = getScaledSkillStats(previewSkill, 1, adminConfig);
              const scaledLv5 = getScaledSkillStats(previewSkill, 5, adminConfig);
              const effLv1 = scaledLv1.effects?.[idx];
              const effLv5 = scaledLv5.effects?.[idx];
              const rawPct = parseStrictNumber(eff.pctDisplay);
              const displayPct = Number.isFinite(rawPct) ? rawPct : 0;

              const updateEffect = (patch: Partial<EffectDraftRow>) => {
                setDraft((prev) => {
                  if (!prev) return prev;
                  const next = prev.effects.map((item, i) => {
                    if (i !== idx) return item;
                    const merged = { ...item, ...patch };
                    if (
                      merged.kind === 'apply_status' &&
                      (patch.kind === 'apply_status' || patch.target !== undefined)
                    ) {
                      const nextAllowed = getAllowedStatusesForTarget(
                        prev.targetType,
                        merged.target
                      );
                      if (!nextAllowed.some((s) => s.id === merged.statusId)) {
                        const first = nextAllowed[0];
                        merged.statusId = first?.id ?? '';
                        if (first) {
                          merged.value = String(first.defaultValue);
                          merged.duration = String(first.durationTurns);
                        }
                      }
                    }
                    return merged;
                  });
                  return { ...prev, effects: next };
                });
              };

              return (
                <div
                  key={idx}
                  data-testid={`admin-skill-editor-effect-row-${idx}`}
                  className="p-2.5 rounded border border-slate-800 bg-[#0D1422] space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-300">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      data-testid={`admin-skill-editor-remove-effect-${idx}`}
                      disabled={draft.effects.length <= 1}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          effects: draft.effects.filter((_, i) => i !== idx),
                        })
                      }
                      className="h-6 px-2 rounded border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-[10px] text-rose-200 cursor-pointer"
                    >
                      {t('admin.skillEditor.removeEffectBtn')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.effectKind')}
                      </span>
                      <select
                        data-testid={`admin-skill-editor-effect-kind-${idx}`}
                        value={eff.kind}
                        onChange={(e) =>
                          updateEffect({
                            kind: e.target.value as SkillEffectSpecKind,
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {SKILL_EFFECT_SPEC_KINDS.map((k) => (
                          <option key={k} value={k}>
                            {t(`admin.skillEditor.effectKind.${k}` as Parameters<typeof t>[0])}
                          </option>
                        ))}
                      </select>
                      <AdminFieldHint
                        testId={`admin-hint-skill-editor-effectKind-${idx}`}
                        text={t('admin.hint.skill-editor.effectKind')}
                      />
                    </label>

                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.effectTarget')}
                      </span>
                      <select
                        data-testid={`admin-skill-editor-effect-target-${idx}`}
                        value={eff.target}
                        onChange={(e) =>
                          updateEffect({
                            target: e.target.value === 'self' ? 'self' : 'skill',
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        <option value="skill">
                          {t('admin.skillEditor.effectTargetSkill')}
                        </option>
                        <option value="self">
                          {t('admin.skillEditor.effectTargetSelf')}
                        </option>
                      </select>
                      <AdminFieldHint
                        testId={`admin-hint-skill-editor-effectTarget-${idx}`}
                        text={t('admin.hint.skill-editor.effectTarget')}
                      />
                    </label>
                  </div>

                  {eff.kind === 'damage' && (
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.fieldPowerMult')}
                      </span>
                      <input
                        type="number"
                        data-testid={`admin-skill-editor-effect-power-${idx}`}
                        step={0.1}
                        value={eff.powerMultiplier}
                        onChange={(e) =>
                          updateEffect({ powerMultiplier: e.target.value })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                      />
                      <span className="text-[10px] text-slate-500 block">
                        {t('admin.skillEditor.fieldPowerMultDesc')}
                      </span>
                      <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                        {t('admin.skillEditor.fieldPowerMultEx', {
                          lv1: Math.round((effLv1?.powerMultiplier ?? 1) * 100),
                          lv5: Math.round((effLv5?.powerMultiplier ?? 1) * 100),
                        })}
                      </span>
                    </label>
                  )}

                  {(eff.kind === 'heal_hp_pct' ||
                    eff.kind === 'restore_shield_pct') && (
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.fieldPct')}
                      </span>
                      <input
                        type="number"
                        data-testid={`admin-skill-editor-effect-pct-${idx}`}
                        step={1}
                        value={eff.pctDisplay}
                        onChange={(e) =>
                          updateEffect({ pctDisplay: e.target.value })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                      />
                      <span className="text-[10px] text-slate-500 block">
                        {eff.kind === 'heal_hp_pct'
                          ? t('admin.skillEditor.fieldHealPctDesc')
                          : t('admin.skillEditor.fieldShieldPctDesc')}
                      </span>
                      <span
                        data-testid={`admin-skill-editor-effect-pct-ex-${idx}`}
                        className="text-[10px] text-emerald-300/90 font-mono-nums block"
                      >
                        {eff.kind === 'heal_hp_pct'
                          ? t('admin.skillEditor.fieldHealPctEx', {
                              pct: displayPct,
                              a: Math.round((effLv1?.pct ?? 0) * 1000),
                              b: Math.round((effLv5?.pct ?? 0) * 1000),
                            })
                          : t('admin.skillEditor.fieldShieldPctEx', {
                              pct: displayPct,
                              a: Math.round((effLv1?.pct ?? 0) * 500),
                              b: Math.round((effLv5?.pct ?? 0) * 500),
                            })}
                      </span>
                    </label>
                  )}

                  {eff.kind === 'restore_sp' && (
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.fieldRestoreSp')}
                      </span>
                      <input
                        type="number"
                        data-testid={`admin-skill-editor-effect-sp-${idx}`}
                        step={1}
                        value={eff.amount}
                        onChange={(e) => updateEffect({ amount: e.target.value })}
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                      />
                      <span className="text-[10px] text-slate-500 block">
                        {t('admin.skillEditor.fieldRestoreSpDesc')}
                      </span>
                      <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                        {t('admin.skillEditor.fieldRestoreSpEx', {
                          a: effLv1?.amount ?? 0,
                          b: effLv5?.amount ?? 0,
                        })}
                      </span>
                    </label>
                  )}

                  {eff.kind === 'apply_status' && (
                    <div className="space-y-2 min-w-0">
                      <label className="space-y-1 block min-w-0">
                        <span className="text-[10px] text-slate-400 block">
                          {t('admin.skillEditor.fieldStatusId')}
                        </span>
                        <select
                          data-testid={`admin-skill-editor-effect-status-${idx}`}
                          value={eff.statusId}
                          onChange={(e) => {
                            const nextEntry = getStatusEntry(e.target.value);
                            updateEffect({
                              statusId: e.target.value,
                              value: nextEntry
                                ? String(nextEntry.defaultValue)
                                : eff.value,
                              duration: nextEntry
                                ? String(nextEntry.durationTurns)
                                : eff.duration,
                            });
                          }}
                          className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                        >
                          {allowedStatuses.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.id} · {lang === 'vi' ? st.nameVi : st.nameEn} ({st.polarity})
                            </option>
                          ))}
                        </select>
                        <AdminFieldHint
                          testId={`admin-hint-skill-editor-statusId-${idx}`}
                          text={t('admin.hint.skill-editor.statusId')}
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                        <label className="space-y-1 block min-w-0">
                          <span className="text-[10px] text-slate-400 block">
                            {t('admin.skillEditor.fieldStatusValue')}
                          </span>
                          <input
                            type="number"
                            data-testid={`admin-skill-editor-effect-status-val-${idx}`}
                            step={0.05}
                            value={eff.value}
                            onChange={(e) =>
                              updateEffect({ value: e.target.value })
                            }
                            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <span className="text-[10px] text-slate-500 block">
                            {t('admin.skillEditor.fieldStatusValueDesc')}
                          </span>
                          <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                            {t('admin.skillEditor.fieldStatusValueEx', {
                              a: Number((effLv1?.value ?? 0).toFixed(3)),
                              b: Number((effLv5?.value ?? 0).toFixed(3)),
                            })}
                          </span>
                        </label>

                        <label className="space-y-1 block min-w-0">
                          <span className="text-[10px] text-slate-400 block">
                            {t('admin.skillEditor.fieldStatusDuration')}
                          </span>
                          <input
                            type="number"
                            data-testid={`admin-skill-editor-effect-duration-${idx}`}
                            step={1}
                            value={eff.duration}
                            onChange={(e) =>
                              updateEffect({ duration: e.target.value })
                            }
                            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <span className="text-[10px] text-slate-500 block">
                            {t('admin.skillEditor.fieldStatusDurationDesc')}
                          </span>
                          <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                            {t('admin.skillEditor.fieldStatusDurationEx', {
                              dur: Math.max(
                                1,
                                Math.round(parseStrictNumber(eff.duration) || 1)
                              ),
                            })}
                          </span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Passive Stat Rows (1..2) */
          <div className="space-y-2 rounded border border-slate-800 bg-slate-950/60 p-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-300">
                {t('admin.skillEditor.passiveTitle', {
                  count: draft.passiveStats.length,
                })}
              </span>
              <button
                type="button"
                data-testid="admin-skill-editor-add-passive"
                disabled={draft.passiveStats.length >= 2}
                onClick={() => {
                  const used = new Set(draft.passiveStats.map((p) => p.key));
                  const nextKey =
                    PASSIVE_STAT_KEYS.find((k) => !used.has(k)) ?? 'defPct';
                  setDraft({
                    ...draft,
                    passiveStats: [
                      ...draft.passiveStats,
                      { key: nextKey, perLevel: '2' },
                    ],
                  });
                }}
                className="h-7 px-2.5 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-[11px] font-semibold text-emerald-200 cursor-pointer"
              >
                {t('admin.skillEditor.addPassiveBtn')}
              </button>
            </div>

            {draft.passiveStats.map((pRow, idx) => {
              const pLv1 =
                getScaledSkillStats(previewSkill, 1, adminConfig).passiveStats?.[idx]
                  ?.value ?? 0;
              const pLv5 =
                getScaledSkillStats(previewSkill, 5, adminConfig).passiveStats?.[idx]
                  ?.value ?? 0;
              const pLvMax =
                getScaledSkillStats(previewSkill, maxSkillLevel, adminConfig)
                  .passiveStats?.[idx]?.value ?? 0;
              const unitSuffix = PASSIVE_KEY_LABELS[pRow.key]?.suffix ?? '';

              return (
                <div
                  key={idx}
                  className="p-2.5 rounded border border-slate-800 bg-[#0D1422] space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-300">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={draft.passiveStats.length <= 1}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          passiveStats: draft.passiveStats.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      className="h-6 px-2 rounded border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-[10px] text-rose-200 cursor-pointer"
                    >
                      {t('admin.skillEditor.removeEffectBtn')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.passiveKey')}
                      </span>
                      <select
                        data-testid={`admin-skill-editor-passive-key-${idx}`}
                        value={pRow.key}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            passiveStats: draft.passiveStats.map((item, i) =>
                              i === idx
                                ? { ...item, key: e.target.value as PassiveStatKey }
                                : item
                            ),
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {PASSIVE_STAT_KEYS.map((k) => (
                          <option key={k} value={k}>
                            {lang === 'vi'
                              ? PASSIVE_KEY_LABELS[k].vi
                              : PASSIVE_KEY_LABELS[k].en}
                          </option>
                        ))}
                      </select>
                      <AdminFieldHint
                        testId={`admin-hint-skill-editor-passiveKey-${idx}`}
                        text={t('admin.hint.skill-editor.passiveKey')}
                      />
                    </label>

                    <label className="space-y-1 block min-w-0">
                      <span className="text-[10px] text-slate-400 block">
                        {t('admin.skillEditor.passivePerLevel')}
                      </span>
                      <input
                        type="number"
                        data-testid={`admin-skill-editor-passive-val-${idx}`}
                        step={0.5}
                        value={pRow.perLevel}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            passiveStats: draft.passiveStats.map((item, i) =>
                              i === idx
                                ? { ...item, perLevel: e.target.value }
                                : item
                            ),
                          })
                        }
                        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                      />
                      <span className="text-[10px] text-slate-500 block">
                        {t('admin.skillEditor.passivePerLevelDesc')}
                      </span>
                      <span className="text-[10px] text-emerald-300/90 font-mono-nums block">
                        {t('admin.skillEditor.passivePerLevelEx', {
                          lv1: `${pLv1}${unitSuffix}`,
                          lv5: `${pLv5}${unitSuffix}`,
                          max: maxSkillLevel,
                          lvMax: `${pLvMax}${unitSuffix}`,
                        })}
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Validation Errors */}
        {validation.errors.length > 0 && (
          <div
            data-testid="admin-skill-editor-errors"
            className="rounded border border-rose-500/40 bg-rose-950/30 p-2 space-y-1 text-[11px] text-rose-200"
          >
            {validation.errors.map((err, i) => (
              <div key={`${err}-${i}`}>• {formatErrorLabel(err)}</div>
            ))}
          </div>
        )}

        {/* Live SkillView Card Preview (Lv1, Lv5, Admin Max Level) */}
        <div
          data-testid="admin-skill-editor-preview"
          className="rounded-lg border border-slate-800 bg-[#0C121D] p-3 space-y-2.5 min-w-0"
        >
          <div className="text-[11px] font-semibold text-amber-300">
            {t('admin.skillEditor.previewTitle')}
          </div>

          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${
                  isPassive
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                }`}
              >
                <SkillIcon icon={previewSkill.icon} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-sky-500/40 bg-sky-500/10 text-sky-300">
                    {getSkillCategoryLabel(lang, previewSkill.category)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-purple-500/40 bg-purple-500/10 text-purple-300">
                    MOD
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {getClassName(lang, draft.classScope)}
                  </span>
                </div>
                <h4 className="font-display text-base font-bold text-slate-100 leading-tight mt-0.5 break-words">
                  {getSkillName(previewSkill, lang)}
                </h4>
              </div>
            </div>

            <div className="text-right font-mono-nums shrink-0">
              <div className="text-xs font-bold text-amber-400">
                {isPassive ? t('admin.skillEditor.categoryPassive') : `${previewSkill.spCost} SP`}
              </div>
              <div className="text-[10px] text-slate-400">
                Lv.{previewSkill.unlockLevel}+ · {previewLv1.cooldownText}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed break-words">
            {getSkillDesc(previewSkill, lang)}
          </p>

          <div className="space-y-1.5 text-[11px] font-mono-nums">
            {[
              { testId: 'lv1', label: 'Lv.1', summary: previewLv1 },
              { testId: 'lv5', label: 'Lv.5', summary: previewLv5 },
              {
                testId: 'lvmax',
                label: t('admin.skillEditor.previewAtMax', { max: maxSkillLevel }),
                summary: previewLvMax,
              },
            ].map(({ testId, label, summary }) => (
              <div
                key={testId}
                data-testid={`admin-skill-editor-preview-${testId}`}
                className="rounded border border-slate-800/80 bg-[#080C14]/80 px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-slate-200"
              >
                <span className="text-emerald-400 font-bold shrink-0">
                  {label}:
                </span>
                {summary.iconIds.map((iconId) => {
                  const row = getCatalogRow(iconId, adminConfig.iconCatalogMods) ?? null;
                  return row ? (
                    <CatalogIcon
                      key={iconId}
                      row={row}
                      size="xs"
                      showBadges={false}
                      showArrowBadge={false}
                      className="shrink-0"
                    />
                  ) : null;
                })}
                <span className="break-words">{summary.primaryText}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Save / Cancel */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={closeDraft}
            className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
          >
            {t('admin.skillEditor.cancelBtn')}
          </button>
          <button
            type="button"
            data-testid="admin-skill-editor-save"
            disabled={validation.errors.length > 0}
            onClick={handleSaveDraft}
            className="h-9 px-4 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer"
          >
            {t('admin.skillEditor.saveBtn')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="admin-skill-editor-block"
      className="space-y-3 min-w-0 max-w-full"
    >
      {/* Top Action Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="admin-skill-editor-new"
          disabled={mods.length >= MAX_SKILL_MODS}
          onClick={() => openDraft(createBlankDraft(mods, catalog))}
          className="h-9 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('admin.skillEditor.newMod')}</span>
        </button>

        <button
          type="button"
          data-testid="admin-skill-editor-export"
          onClick={handleExportJson}
          className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('admin.skillEditor.exportJson')}</span>
        </button>

        <button
          type="button"
          data-testid="admin-skill-editor-import"
          onClick={() => fileInputRef.current?.click()}
          className="h-9 px-3 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{t('admin.skillEditor.importJson')}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          data-testid="admin-skill-editor-import-input"
          onChange={handleImportFileChange}
          className="hidden"
        />
      </div>

      {/* Import status / overwrite confirmation */}
      {importBanner && (
        <div
          data-testid="admin-skill-editor-import-status"
          className="rounded border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs text-emerald-200"
        >
          {importBanner}
        </div>
      )}

      {pendingImport && (
        <div
          data-testid="admin-skill-editor-import-confirm"
          className="rounded border border-amber-500/50 bg-amber-950/30 p-2.5 space-y-2 text-xs text-amber-200"
        >
          <div className="break-words">
            {t('admin.skillEditor.importOverwriteTitle', {
              count: pendingImport.collisionIds.length,
              ids: pendingImport.collisionIds.join(', '),
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="admin-skill-editor-import-overwrite"
              onClick={() =>
                applyImportedRows(
                  pendingImport.validRows,
                  true,
                  pendingImport.skippedErrors
                )
              }
              className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {t('admin.skillEditor.importOverwriteBtn')}
            </button>
            <button
              type="button"
              data-testid="admin-skill-editor-import-skip-dup"
              onClick={() =>
                applyImportedRows(
                  pendingImport.validRows,
                  false,
                  pendingImport.skippedErrors
                )
              }
              className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-xs cursor-pointer"
            >
              {t('admin.skillEditor.importSkipDupBtn')}
            </button>
            <button
              type="button"
              data-testid="admin-skill-editor-import-cancel"
              onClick={() => setPendingImport(null)}
              className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs cursor-pointer"
            >
              {t('admin.skillEditor.cancelBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Desktop Form Inline / Mobile BottomSheet */}
      {draft && !isMobile && renderFormAndPreview()}
      {draft && isMobile && (
        <BottomSheet
          open={true}
          onClose={closeDraft}
          size="large"
          testId="admin-skill-editor-sheet"
          title={
            draft.mode === 'edit'
              ? t('admin.skillEditor.formEditTitle', {
                  id: draft.originalId ?? draft.id,
                })
              : t('admin.skillEditor.formCreateTitle')
          }
        >
          {renderFormAndPreview()}
        </BottomSheet>
      )}

      {/* Mod Skills List */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1422] p-3 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-purple-300">
          {t('admin.skillEditor.modsListTitle', {
            count: mods.length,
            max: MAX_SKILL_MODS,
          })}
        </div>

        {mods.length === 0 ? (
          <div className="text-xs text-slate-400 py-2">
            {t('admin.skillEditor.modsEmpty')}
          </div>
        ) : (
          <div className="space-y-1.5">
            {mods.map((mod) => {
              const learnedClasses = getLearnedClassesForSkill(
                pilot?.gears,
                mod.id
              );
              const deleteBlockedReason =
                learnedClasses.length > 0
                  ? t('admin.skillEditor.learnedDeleteBlocked', {
                      classes: learnedClasses
                        .map((c) => getClassName(lang, c))
                        .join(', '),
                    })
                  : '';
              const iconRow =
                getCatalogRow(mod.iconId, adminConfig.iconCatalogMods) ?? null;

              return (
                <div
                  key={mod.id}
                  data-testid={`admin-skill-mod-row-${mod.id}`}
                  className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <CatalogIcon
                      row={iconRow}
                      size="xs"
                      showBadges={false}
                      showArrowBadge={false}
                      className="shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {getSkillName(mod, lang)}
                        </span>
                        {mod.disabled && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400">
                            {t('admin.skillEditor.disabledTag')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        {mod.id} ·{' '}
                        {mod.classScope === 'general'
                          ? t('skill.scope.general')
                          : getClassName(lang, mod.classScope)}{' '}
                        · {getSkillCategoryLabel(lang, mod.category)} · Lv.
                        {mod.unlockLevel}
                      </div>
                      {deleteBlockedReason && (
                        <div
                          data-testid={`admin-skill-mod-learned-note-${mod.id}`}
                          className="text-[10px] text-amber-300/90 mt-0.5"
                        >
                          {deleteBlockedReason}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`admin-skill-mod-edit-${mod.id}`}
                      onClick={() => openDraft(modToDraft(mod))}
                      className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{t('admin.skillEditor.editBtn')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-skill-mod-toggle-${mod.id}`}
                      onClick={() => handleToggleMod(mod.id)}
                      className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Power className="w-3 h-3" />
                      <span>
                        {mod.disabled
                          ? t('admin.skillEditor.enableBtn')
                          : t('admin.skillEditor.disableBtn')}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-skill-mod-clone-${mod.id}`}
                      disabled={mods.length >= MAX_SKILL_MODS}
                      onClick={() =>
                        openDraft(
                          cloneSystemSkillToModDraft(mod, mods, catalog)
                        )
                      }
                      className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-[11px] text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t('admin.skillEditor.cloneBtn')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-skill-mod-delete-${mod.id}`}
                      disabled={learnedClasses.length > 0}
                      title={deleteBlockedReason || undefined}
                      onClick={() => handleDeleteMod(mod.id)}
                      className="h-7 px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t('admin.skillEditor.deleteBtn')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* System Skills List (Read-Only + Clone) */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1422] p-3 space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {t('admin.skillEditor.sysListTitle', {
                count: filteredSysSkills.length,
              })}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="relative block min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="admin-skill-editor-sys-search"
                value={sysSearch}
                onChange={(e) => setSysSearch(e.target.value)}
                placeholder={t('admin.skillEditor.sysSearchPlaceholder')}
                className="w-full h-8 pl-8 pr-2 rounded border border-slate-700 bg-slate-900 text-xs"
              />
            </label>
            <AdminFieldHint
              testId="admin-hint-skill-editor-sysSearch"
              text={t('admin.hint.skill-editor.sysSearch')}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <select
              data-testid="admin-skill-editor-sys-class-filter"
              value={sysClassFilter}
              onChange={(e) => setSysClassFilter(e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              <option value="all">{t('admin.skillEditor.filterAllClasses')}</option>
              <option value="general">{t('skill.scope.general')}</option>
              {MECH_CLASS_LIST.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {getClassName(lang, cls.id)}
                </option>
              ))}
            </select>
            <AdminFieldHint
              testId="admin-hint-skill-editor-sysClassFilter"
              text={t('admin.hint.skill-editor.sysClassFilter')}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <select
              data-testid="admin-skill-editor-sys-type-filter"
              value={sysCategoryFilter}
              onChange={(e) => setSysCategoryFilter(e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
            >
              <option value="all">{t('admin.skillEditor.filterAllTypes')}</option>
              <option value="active">{t('admin.skillEditor.categoryActive')}</option>
              <option value="passive">{t('admin.skillEditor.categoryPassive')}</option>
            </select>
            <AdminFieldHint
              testId="admin-hint-skill-editor-sysTypeFilter"
              text={t('admin.hint.skill-editor.sysTypeFilter')}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          {filteredSysSkills.map((sys) => (
            <div
              key={sys.id}
              data-testid={`admin-skill-sys-row-${sys.id}`}
              className="p-2 rounded border border-slate-800/80 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 min-w-0"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-7 h-7 rounded border border-slate-700 bg-slate-900 flex items-center justify-center shrink-0 text-sky-300">
                  <SkillIcon icon={sys.icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-200 truncate">
                      {getSkillName(lang, sys.id)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400">
                      {t('admin.skillEditor.readOnlyTag')}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono truncate">
                    {sys.id} ·{' '}
                    {sys.classScope === 'general'
                      ? t('skill.scope.general')
                      : getClassName(lang, sys.classScope)}{' '}
                    · {getSkillCategoryLabel(lang, sys.category)} · Lv.
                    {sys.unlockLevel}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid={`admin-skill-sys-clone-${sys.id}`}
                disabled={mods.length >= MAX_SKILL_MODS}
                onClick={() =>
                  openDraft(cloneSystemSkillToModDraft(sys, mods, catalog))
                }
                className="h-7 px-2.5 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 text-[11px] font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>{t('admin.skillEditor.cloneBtn')}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
