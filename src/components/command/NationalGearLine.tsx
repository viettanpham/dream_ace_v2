import { getNationalGearSummary } from '../../engine/fleets';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

/** GEAR the nation has to hand out, without the commander's own fleets. */
export function NationalGearLine() {
  const { lang, t } = useI18n();
  const gear = getNationalGearSummary(useGameStore((s) => s.pilot));
  const fmt = (n: number) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  return (
    <div data-testid="national-gear-line" className="space-y-0.5 min-w-0 break-words">
      <p className="font-semibold text-sky-100">
        {t('nationalGear.main', { available: fmt(gear.available), total: fmt(gear.total) })}
      </p>
      <p className="text-xs text-slate-400">
        {t('nationalGear.detail', {
          reserve: fmt(gear.reserve),
          free: fmt(gear.free),
          moving: fmt(gear.moving),
          fighting: fmt(gear.fighting),
          repairing: fmt(gear.repairing),
        })}
      </p>
    </div>
  );
}
