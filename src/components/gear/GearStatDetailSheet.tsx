import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import {
  buildGearStatSourceLines,
  type GearStatBreakdownInput,
  type GearStatDetailKey,
  type GearStatSourceKind,
} from '../../utils/gearStatBreakdown';
import { BottomSheet } from '../BottomSheet';

const SOURCE_LABEL_KEYS: Record<GearStatSourceKind, TranslationKey> = {
  base: 'gear.statSheet.srcBase',
  level: 'gear.statSheet.srcLevel',
  points: 'gear.statSheet.srcPoints',
  items: 'gear.statSheet.srcItems',
  modules: 'gear.statSheet.srcModules',
  passives: 'gear.statSheet.srcPassives',
  buffs: 'gear.statSheet.srcBuffs',
  statsScale: 'gear.statSheet.srcStatsScale',
  critBase: 'gear.statSheet.srcCritBase',
  critBonus: 'gear.statSheet.srcCritBonus',
};

interface GearStatDetailSheetProps {
  open: boolean;
  statKey: GearStatDetailKey | null;
  label: string;
  valueText: string;
  icon: ReactNode;
  breakdownInput?: GearStatBreakdownInput | null;
  onClose: () => void;
}

export function GearStatDetailSheet({
  open,
  statKey,
  label,
  valueText,
  icon,
  breakdownInput,
  onClose,
}: GearStatDetailSheetProps) {
  const { t } = useI18n();

  if (!open || !statKey) return null;

  const descKey = `gear.statSheet.desc.${statKey}` as TranslationKey;
  const raiseKey = `gear.statSheet.raise.${statKey}` as TranslationKey;
  const sourceLines = buildGearStatSourceLines(statKey, breakdownInput);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dock="bottom"
      testId="gear-stat-detail-sheet"
      title={
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 flex items-center justify-center">
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </div>
      }
      subtitle={`${t('gear.statSheet.currentValue')}: ${valueText}`}
    >
      <div className="space-y-3 text-sm text-slate-200">
        <div className="rounded-lg border border-slate-800 bg-[#080C14] px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            {t('gear.statSheet.currentValue')}
          </span>
          <span
            data-testid="gear-stat-detail-value"
            className="font-mono-nums text-base font-bold text-slate-50"
          >
            {valueText}
          </span>
        </div>

        <section className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('gear.statSheet.whatItDoes')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {t(descKey)}
          </p>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('gear.statSheet.sources')}
          </h3>
          {sourceLines.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('gear.statSheet.srcNone')}
            </p>
          ) : (
            <ul
              data-testid="gear-stat-detail-sources"
              className="rounded-lg border border-slate-800/90 bg-[#080C14] divide-y divide-slate-800/70"
            >
              {sourceLines.map((line, idx) => (
                <li
                  key={`${line.kind}-${idx}`}
                  data-source-kind={line.kind}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-300">
                    {t(SOURCE_LABEL_KEYS[line.kind])}
                  </span>
                  <span className="font-mono-nums font-semibold text-slate-100 shrink-0">
                    {line.valueText}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('gear.statSheet.howToRaise')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {t(raiseKey)}
          </p>
        </section>
      </div>
    </BottomSheet>
  );
}
