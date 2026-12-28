import type {
  PilotAccount,
  SabotageSubKind,
  StorytellerConfig,
  WorldOp,
} from '../types/game';
import type { TranslationKey } from '../i18n/en';
import { getSectorFaction } from '../engine/frontline';
import { getEnemyIntelLevel } from '../engine/enemyFaction';
import { getMapNodes } from '../data/maps';

export function getWorldOpKindLabel(
  opKind: string,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string,
  cfg?: StorytellerConfig | null,
  lang: 'vi' | 'en' = 'vi'
): string {
  const row = cfg?.ops?.find((o) => o.id === opKind);
  if (row) {
    const custom = lang === 'en' ? row.nameEn : row.nameVi;
    if (custom && custom.trim()) return custom.trim();
  }
  if (opKind === 'tong_tan_cong') return t('worldOp.kind.tong_tan_cong');
  if (opKind === 'pha_hoai') return t('worldOp.kind.pha_hoai');
  return opKind;
}

export function getWorldOpSubLabel(
  subKind: SabotageSubKind | string | undefined,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string
): string {
  switch (subKind) {
    case 'phong_toa_tiep_te':
      return t('worldOp.sub.phong_toa_tiep_te');
    case 'gay_nhieu_radar':
      return t('worldOp.sub.gay_nhieu_radar');
    case 'tang_vien_tien_tuyen':
      return t('worldOp.sub.tang_vien_tien_tuyen');
    default:
      return t('worldOp.sub.none');
  }
}

export function getWorldOpEffectLine(
  kind: string,
  subKind: SabotageSubKind | string | undefined,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string
): string {
  if (kind === 'tong_tan_cong') return t('worldOp.effect.tong_tan_cong');
  if (subKind === 'phong_toa_tiep_te') {
    return t('worldOp.effect.phong_toa_tiep_te');
  }
  if (subKind === 'gay_nhieu_radar') {
    return t('worldOp.effect.gay_nhieu_radar');
  }
  if (subKind === 'tang_vien_tien_tuyen') {
    return t('worldOp.effect.tang_vien_tien_tuyen');
  }
  return t('worldOp.effect.phong_toa_tiep_te');
}

export function getWorldOpDaysLeft(op: WorldOp, worldDay: number): number {
  const safeDay = Math.max(0, Math.floor(worldDay));
  if (op.status === 'countdown') {
    return Math.max(0, Math.ceil(op.activeFromDay - safeDay));
  }
  if (op.status === 'active') {
    return Math.max(0, Math.ceil(op.endDay - safeDay));
  }
  return 0;
}

export function getWorldOpTimeText(
  op: WorldOp,
  worldDay: number,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string
): string {
  const days = getWorldOpDaysLeft(op, worldDay);
  if (op.status === 'countdown') {
    return t('worldOp.status.countdown', { days });
  }
  if (op.status === 'active') {
    return t('worldOp.status.active', { days });
  }
  if (op.status === 'countered') {
    return t('worldOp.status.countered');
  }
  return t('worldOp.status.ended');
}

export function isSectorInWorldOp(op: WorldOp, sectorId: string): boolean {
  if (op.targetId === sectorId) return true;
  if (op.counterBaseId === sectorId) return true;
  return Array.isArray(op.areaIds) && op.areaIds.includes(sectorId);
}

/**
 * Returns valid target sector IDs for the commander launching an allied op.
 */
export function getValidAlliedOpTargets(
  pilot: PilotAccount,
  opKind: string
): string[] {
  const nodes = getMapNodes();
  if (opKind === 'tong_tan_cong') {
    return nodes
      .filter((n) => getSectorFaction(pilot, n.id) === 'hostile')
      .map((n) => n.id);
  }
  // Sabotage prefers hostile bases (intel-visible or frontier); fall back to all hostile
  const hostile = nodes.filter((n) => getSectorFaction(pilot, n.id) === 'hostile');
  const intelVisible = hostile.filter(
    (n) => getEnemyIntelLevel(pilot, n.id) >= 1
  );
  return (intelVisible.length > 0 ? intelVisible : hostile).map((n) => n.id);
}
