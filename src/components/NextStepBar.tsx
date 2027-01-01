import { ArrowUpCircle, Mail, Rocket, ShieldAlert, type LucideIcon } from 'lucide-react';
import { getMapNodes } from '../data/maps';
import { isContested } from '../engine/frontline';
import { getSectorName, useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import { getInboxBadgeState, useQuickInboxStore } from './QuickInboxDialog';

/**
 * One line that says what to do next, with one button. Order: a base under
 * attack, points to spend, a letter that runs out, then the next fight.
 */
export function NextStepBar({ onSelectSector }: { onSelectSector: (id: string) => void }) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const openInbox = useQuickInboxStore((s) => s.open);

  const unlocked = pilot.unlockedSectorIds ?? [];
  const fought = Object.values(pilot.gears).reduce((n, g) => n + (g.battlesFought ?? 0), 0);
  const attacked = unlocked.find((id) => pilot.baseStates?.[id]?.underAttack);
  const points = pilot.gears[pilot.activeGearId]?.unspentPoints ?? 0;
  const target = getMapNodes().find(
    (n) =>
      unlocked.includes(n.id) &&
      pilot.baseStates?.[n.id]?.faction !== 'allied' &&
      isContested(pilot, n.id)
  );

  let step: { Icon: LucideIcon; tone: string; text: string; btn: string; run: () => void } | null =
    null;
  if (fought === 0 && target) {
    step = {
      Icon: Rocket,
      tone: 'attack',
      text: t('nextStep.first', { base: getSectorName(lang, target.id) }),
      btn: t('mapFinder.fight'),
      run: () => onSelectSector(target.id),
    };
  } else if (attacked) {
    step = {
      Icon: ShieldAlert,
      tone: 'attack',
      text: t('nextStep.attacked', { base: getSectorName(lang, attacked) }),
      btn: t('nextStep.defend'),
      run: () => onSelectSector(attacked),
    };
  } else if (points > 0) {
    step = {
      Icon: ArrowUpCircle,
      tone: 'grow',
      text: t('nextStep.points', { n: points }),
      btn: t('nextStep.spend'),
      run: () => setActiveTab('garage'),
    };
  } else if (getInboxBadgeState(pilot).hasUrgent) {
    step = {
      Icon: Mail,
      tone: 'see',
      text: t('nextStep.letter'),
      btn: t('nextStep.openInbox'),
      run: openInbox,
    };
  } else if (target) {
    step = {
      Icon: Rocket,
      tone: 'attack',
      text: t('nextStep.fight', { base: getSectorName(lang, target.id) }),
      btn: t('mapFinder.fight'),
      run: () => onSelectSector(target.id),
    };
  }
  if (!step) return null;

  return (
    <div
      data-testid="next-step-bar"
      className="rounded-lg border border-amber-400/60 bg-amber-500/10 px-2.5 py-1.5 flex items-center gap-2.5 min-w-0"
    >
      <step.Icon className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
      <p className="flex-1 min-w-0 text-[13px] sm:text-sm text-slate-100 leading-snug">
        <b className="text-amber-200">{t('nextStep.label')}</b> {step.text}
      </p>
      <button
        type="button"
        data-tone={step.tone}
        data-testid="next-step-btn"
        onClick={step.run}
        className="min-h-[44px] px-3.5 rounded inline-flex items-center gap-1.5 text-[13px] shrink-0 cursor-pointer whitespace-nowrap"
      >
        <step.Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        {step.btn}
      </button>
    </div>
  );
}
