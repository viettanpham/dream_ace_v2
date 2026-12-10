import { Shield, Swords } from 'lucide-react';
import {
  computeWinsRemaining,
  getBaseSiege,
  getSiegePct,
} from '../engine/baseSiege';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type {
  BaseLifeConfig,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BattleKind,
} from '../types/game';

export type BattleStatusStripMode = 'assault' | 'defend';
export type BattleStatusAdvantage = 'defense' | 'attack' | 'even';

export interface BattleStatusStripInfo {
  mode: BattleStatusStripMode;
  round: number;
  baseName: string;
  shieldPct: number;
  hpPct: number;
  combinedPct: number;
  advantage: BattleStatusAdvantage;
  winsToCapture: number;
}

export interface ResolveBattleStatusStripInput {
  enabled: boolean;
  battleKind?: BattleKind;
  round: number;
  baseName: string;
  baseState: BaseRuntimeState | null | undefined;
  baseType: BaseType | null | undefined;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  winsToCaptureOverride?: number;
}

export function isBaseAssaultOrDefenceKind(kind?: BattleKind): boolean {
  return kind === undefined || kind === 'assault' || kind === 'defend';
}

export function resolveBattleStatusStripInfo(
  input: ResolveBattleStatusStripInput
): BattleStatusStripInfo | null {
  if (!input.enabled) return null;
  if (!isBaseAssaultOrDefenceKind(input.battleKind)) return null;
  if (!input.baseType) return null;

  const siege = getBaseSiege(
    input.baseState,
    input.baseType,
    input.baseSiegeCfg,
    input.baseLifeCfg
  );
  const { shieldPct, hpPct } = getSiegePct(siege);
  const totalCur = siege.shield + siege.hp;
  const totalMax = siege.maxShield + siege.maxHp;
  const combinedPct =
    totalMax > 0
      ? Math.max(0, Math.min(100, Math.round((totalCur / totalMax) * 100)))
      : 50;

  const advantage: BattleStatusAdvantage =
    combinedPct > 50 ? 'defense' : combinedPct < 50 ? 'attack' : 'even';

  const mode: BattleStatusStripMode =
    input.battleKind === 'defend' || input.baseState?.faction === 'allied'
      ? 'defend'
      : 'assault';

  const winsToCapture =
    typeof input.winsToCaptureOverride === 'number' &&
    Number.isFinite(input.winsToCaptureOverride) &&
    input.winsToCaptureOverride >= 0
      ? Math.floor(input.winsToCaptureOverride)
      : computeWinsRemaining(siege, input.baseSiegeCfg);

  return {
    mode,
    round: Math.max(1, Math.floor(input.round || 1)),
    baseName: input.baseName,
    shieldPct,
    hpPct,
    combinedPct,
    advantage,
    winsToCapture,
  };
}

export function formatBattleStatusStripText(
  info: BattleStatusStripInfo,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  if (info.mode === 'defend') {
    return t('battle.statusStrip.defend', {
      round: info.round,
      name: info.baseName,
      shieldPct: info.shieldPct,
      hpPct: info.hpPct,
    });
  }

  const sideKey: TranslationKey =
    info.advantage === 'defense'
      ? 'battle.statusStrip.defenseAhead'
      : info.advantage === 'attack'
      ? 'battle.statusStrip.attackAhead'
      : 'battle.statusStrip.even';

  return t('battle.statusStrip.assault', {
    round: info.round,
    side: t(sideKey),
    wins: info.winsToCapture,
  });
}

export interface BattleStatusStripProps extends ResolveBattleStatusStripInput {
  variant: 'phone' | 'desktop';
}

export function BattleStatusStrip({
  variant,
  ...input
}: BattleStatusStripProps) {
  const { t } = useI18n();
  const info = resolveBattleStatusStripInfo(input);
  if (!info) return null;

  const text = formatBattleStatusStripText(info, t);
  const Icon = info.mode === 'defend' ? Shield : Swords;
  const iconToneClass =
    info.mode === 'defend'
      ? 'text-sky-300'
      : info.advantage === 'attack'
      ? 'text-emerald-300'
      : info.advantage === 'defense'
      ? 'text-amber-300'
      : 'text-slate-300';

  return (
    <div
      data-testid="battle-status-strip"
      data-strip-variant={variant}
      data-strip-mode={info.mode}
      data-strip-advantage={info.advantage}
      title={text}
      className={
        variant === 'phone'
          ? 'shrink-0 h-7 min-h-[28px] max-h-[28px] w-full max-w-full min-w-0 overflow-hidden border-b border-slate-800/80 bg-slate-950/90 px-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-200'
          : 'shrink-0 h-7 min-h-[28px] max-h-[28px] w-full max-w-full min-w-0 overflow-hidden rounded-md border border-slate-800/80 bg-slate-950/85 px-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-200'
      }
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${iconToneClass}`}
        aria-hidden="true"
      />
      <span
        data-testid="battle-status-strip-text"
        className="block min-w-0 flex-1 truncate whitespace-nowrap leading-none"
      >
        {text}
      </span>
    </div>
  );
}
