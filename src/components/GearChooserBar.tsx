import { useState } from 'react';
import { ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { getGarageUnlockCost } from '../data/balance';
import { MECH_CLASS_LIST } from '../data/classes';
import { getClassName, useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type { MechClassId } from '../types/game';
import { FighterSvg } from './FighterSvg';

export const GEAR_CHOOSER_EXPANDED_KEY = 'dreamAce.gearChooserExpanded.v1';

function readChooserExpanded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GEAR_CHOOSER_EXPANDED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeChooserExpanded(expanded: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GEAR_CHOOSER_EXPANDED_KEY,
      expanded ? 'true' : 'false'
    );
  } catch {
    // Ignore storage errors
  }
}

interface GearChooserBarProps {
  onBeforeSelectOrBuy?: (classId: MechClassId) => void;
}

export function GearChooserBar({ onBeforeSelectOrBuy }: GearChooserBarProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const selectActiveGear = useGameStore((s) => s.selectActiveGear);
  const buyGear = useGameStore((s) => s.buyGear);
  const [expanded, setExpanded] = useState<boolean>(() => readChooserExpanded());

  const ownedCount = MECH_CLASS_LIST.filter(
    (c) => pilot.gears[c.id]?.owned
  ).length;
  const nextGearPrice = getGarageUnlockCost(ownedCount);
  const activeGear = pilot.gears[pilot.activeGearId];
  const activeName = getClassName(lang, pilot.activeGearId);
  const activeLevel = activeGear?.level ?? 1;

  const toggle = () => {
    setExpanded((prev) => {
      const next = !prev;
      writeChooserExpanded(next);
      return next;
    });
  };

  return (
    <section
      data-testid="gear-chooser-bar"
      data-expanded={expanded ? 'true' : 'false'}
      className="w-full min-w-0 rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-3 py-2"
    >
      <button
        type="button"
        data-testid="gear-chooser-toggle"
        aria-expanded={expanded}
        onClick={toggle}
        className="w-full min-h-[44px] sm:min-h-[36px] flex items-center justify-between gap-2 text-left cursor-pointer min-w-0"
      >
        <h2 className="text-xs sm:text-sm font-semibold text-slate-200 leading-snug break-words min-w-0">
          {t('gear.ui.chooserHeader', {
            name: activeName,
            level: activeLevel,
            owned: ownedCount,
            total: MECH_CLASS_LIST.length,
          })}
        </h2>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-slate-100 shrink-0">
          <span>{expanded ? t('gear.ui.collapse') : t('gear.ui.expand')}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-amber-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div
          data-testid="gear-chooser-chips"
          className="pt-2.5 mt-1 border-t border-slate-800/80 flex flex-wrap items-center gap-2 min-w-0"
        >
          {MECH_CLASS_LIST.map((cls) => {
            const gear = pilot.gears[cls.id];
            const isOwned = Boolean(gear?.owned);
            const isSelected = isOwned && pilot.activeGearId === cls.id;
            const canAfford = pilot.credits >= nextGearPrice;
            const className = getClassName(lang, cls.id);

            const handleClick = () => {
              if (isOwned) {
                onBeforeSelectOrBuy?.(cls.id);
                selectActiveGear(cls.id);
                return;
              }
              if (!canAfford) return;
              onBeforeSelectOrBuy?.(cls.id);
              buyGear(cls.id);
            };

            return (
              <button
                key={cls.id}
                type="button"
                data-testid={`gear-chooser-chip-${cls.id}`}
                data-selected={isSelected ? 'true' : 'false'}
                aria-pressed={isOwned ? isSelected : undefined}
                disabled={!isOwned && !canAfford}
                onClick={handleClick}
                title={
                  isOwned
                    ? `${className} · Lv ${gear.level}`
                    : canAfford
                    ? t('garage.buyGear', {
                        cost: nextGearPrice.toLocaleString(),
                      })
                    : t('garage.needMoreCr', {
                        cost: nextGearPrice.toLocaleString(),
                      })
                }
                className={`shrink-0 min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-2 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200 font-bold shadow-[0_0_0_1px_rgba(251,191,36,0.25)]'
                    : isOwned
                    ? 'border-slate-700/90 bg-slate-900/80 hover:border-slate-600 text-slate-200 font-medium'
                    : 'border-slate-800/90 bg-[#080C14]/90 hover:border-slate-700 text-slate-400 disabled:opacity-55 disabled:cursor-not-allowed'
                }`}
              >
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded border border-slate-800 bg-[#080C14] flex items-center justify-center shrink-0">
                  <FighterSvg
                    classId={cls.id}
                    side="ally"
                    facing="right"
                    size="sm"
                    className={`w-6 h-6 sm:w-7 sm:h-7 ${
                      isOwned ? '' : 'opacity-45 grayscale'
                    }`}
                  />
                </span>

                <span className="truncate max-w-[120px]">{className}</span>

                {isOwned ? (
                  <span
                    className={`font-mono-nums text-[11px] ${
                      isSelected ? 'text-amber-300 font-bold' : 'text-slate-400'
                    }`}
                  >
                    Lv {gear.level}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono-nums text-[11px] text-amber-300/90">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                    <span>{nextGearPrice.toLocaleString()} CR</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
