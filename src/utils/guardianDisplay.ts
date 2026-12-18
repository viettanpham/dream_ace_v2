import type { CSSProperties } from 'react';
import { getCatalogRow } from '../data/iconCatalog';
import {
  formatGuardianModeText,
  GUARDIAN_DISPLAY_CLASS_LABEL,
  sanitizeCapitalGuardianConfig,
} from '../engine/capitalGuardian';
import type {
  CapitalGuardianConfig,
  CapitalGuardianOverlordModeId,
  CombatUnit,
  IconCatalogModRow,
  Language,
} from '../types/game';

export const GUARDIAN_ICON_CATALOG_ID = 'EV17';
export const GUARDIAN_FALLBACK_SYMBOL = 'sailing';

export interface GuardianFrenzyDisplay {
  active: boolean;
  stacks: number;
  atkPct: number;
}

export interface GuardianChipItem {
  kind: 'multi' | 'frenzy' | 'overlord';
  text: string;
  mode?: CapitalGuardianOverlordModeId;
}

export function getGuardianClassSymbol(
  iconMods?: readonly IconCatalogModRow[] | null
): string {
  return (
    getCatalogRow(GUARDIAN_ICON_CATALOG_ID, iconMods)?.symbol ??
    GUARDIAN_FALLBACK_SYMBOL
  );
}

export function getGuardianClassLabel(
  unit: Pick<CombatUnit, 'isGuardian' | 'displayClassLabel'>,
  lang: Language = 'vi'
): string {
  if (unit.displayClassLabel && unit.displayClassLabel.trim().length > 0) {
    return unit.displayClassLabel;
  }
  return lang === 'en' ? 'Mothership' : GUARDIAN_DISPLAY_CLASS_LABEL;
}

export function getGuardianNextMultiTargetCount(
  unit: Pick<CombatUnit, 'isGuardian' | 'guardianAttackCount'>,
  cfg?: Partial<CapitalGuardianConfig> | null
): number {
  const cleanCfg = sanitizeCapitalGuardianConfig(cfg);
  if (!cleanCfg.switchOn) return 1;
  const nextAttack = Math.max(1, Math.floor(unit.guardianAttackCount ?? 0) + 1);
  return Math.max(1, Math.min(cleanCfg.multi.maxTargets, nextAttack));
}

export function getGuardianFrenzyDisplay(
  round: number,
  cfg?: Partial<CapitalGuardianConfig> | null
): GuardianFrenzyDisplay {
  const cleanCfg = sanitizeCapitalGuardianConfig(cfg);
  if (!cleanCfg.switchOn) {
    return { active: false, stacks: 0, atkPct: 0 };
  }
  const f = cleanCfg.frenzy;
  if (round < f.startRound || f.maxStacks <= 0) {
    return { active: false, stacks: 0, atkPct: 0 };
  }
  const step = Math.max(1, f.everyRounds);
  const rawStacks = 1 + Math.floor((round - f.startRound) / step);
  const stacks = Math.min(f.maxStacks, Math.max(1, rawStacks));
  const atkPct = f.firstPct + (stacks - 1) * f.perStackPct;
  return { active: true, stacks, atkPct };
}

export function getGuardianOverlordModeName(
  mode: CapitalGuardianOverlordModeId | null | undefined,
  cfg?: Partial<CapitalGuardianConfig> | null
): string | null {
  if (!mode) return null;
  const cleanCfg = sanitizeCapitalGuardianConfig(cfg);
  const step = cleanCfg.overlord.find((s) => s.id === mode);
  if (step?.nameVi) return step.nameVi;
  if (mode === 'silver') return 'SILVER MODE';
  if (mode === 'golden') return 'GOLDEN MODE';
  return 'GOD MODE';
}

export function getGuardianOverlordModeText(
  mode: CapitalGuardianOverlordModeId,
  lang: Language,
  cfg?: Partial<CapitalGuardianConfig> | null,
  nationName?: string | null
): string {
  const cleanCfg = sanitizeCapitalGuardianConfig(cfg);
  const entry = cleanCfg.modeTexts[mode];
  const raw = lang === 'en' ? entry.en : entry.vi;
  return formatGuardianModeText(raw, lang, nationName);
}

export function getGuardianModeGlowStyle(
  mode: CapitalGuardianOverlordModeId | null | undefined
): CSSProperties | undefined {
  if (mode === 'silver') {
    return {
      borderColor: '#cbd5e1',
      boxShadow:
        '0 0 12px rgba(203, 213, 225, 0.55), inset 0 0 8px rgba(226, 232, 240, 0.18)',
    };
  }
  if (mode === 'golden') {
    return {
      borderColor: '#fbbf24',
      boxShadow:
        '0 0 14px rgba(251, 191, 36, 0.62), inset 0 0 10px rgba(251, 191, 36, 0.22)',
    };
  }
  if (mode === 'god') {
    return {
      borderColor: '#f8fafc',
      boxShadow:
        '0 0 16px rgba(248, 250, 252, 0.72), inset 0 0 10px rgba(248, 250, 252, 0.28)',
    };
  }
  return undefined;
}

export function getGuardianModeAccentColor(
  mode: CapitalGuardianOverlordModeId | null | undefined
): string | null {
  if (mode === 'silver') return '#cbd5e1';
  if (mode === 'golden') return '#fbbf24';
  if (mode === 'god') return '#f8fafc';
  return null;
}

export function buildGuardianChips(
  unit: Pick<
    CombatUnit,
    'isGuardian' | 'guardianAttackCount' | 'guardianOverlordMode'
  >,
  round: number,
  cfg?: Partial<CapitalGuardianConfig> | null,
  lang: Language = 'vi'
): GuardianChipItem[] {
  if (!unit.isGuardian) return [];
  const chips: GuardianChipItem[] = [];

  const nextTargets = getGuardianNextMultiTargetCount(unit, cfg);
  chips.push({
    kind: 'multi',
    text:
      lang === 'en'
        ? `Multi-target ×${nextTargets}`
        : `Đa mục tiêu ×${nextTargets}`,
  });

  const frenzy = getGuardianFrenzyDisplay(round, cfg);
  if (frenzy.active) {
    chips.push({
      kind: 'frenzy',
      text:
        lang === 'en'
          ? `Frenzy R${frenzy.stacks} +${frenzy.atkPct}% ATK`
          : `Cuồng bạo R${frenzy.stacks} +${frenzy.atkPct}% công`,
    });
  }

  const mode = unit.guardianOverlordMode ?? null;
  const modeName = getGuardianOverlordModeName(mode, cfg);
  if (mode && modeName) {
    chips.push({
      kind: 'overlord',
      mode,
      text: `OVER LORD · ${modeName}`,
    });
  }

  return chips;
}
