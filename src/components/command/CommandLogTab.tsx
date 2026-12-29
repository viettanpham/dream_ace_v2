import { useMemo, useState } from 'react';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { WorldNewsKind } from '../../types/game';
import { NewsLineWithBaseChips } from './BaseLinkChip';

export type CommandLogFilter = 'all' | 'raid' | 'clash' | 'mission' | 'freelancer';

const LOG_FILTER_CHIPS: readonly {
  id: CommandLogFilter;
  labelKey: TranslationKey;
}[] = [
  { id: 'all', labelKey: 'command.log.filter.all' },
  { id: 'raid', labelKey: 'command.log.filter.raid' },
  { id: 'clash', labelKey: 'command.log.filter.clash' },
  { id: 'mission', labelKey: 'command.log.filter.mission' },
  { id: 'freelancer', labelKey: 'civilForce.logFilter' },
];

const RAID_NEWS_KINDS: ReadonlySet<WorldNewsKind> = new Set([
  'raid',
  'garrison',
]);

const CLASH_NEWS_KINDS: ReadonlySet<WorldNewsKind> = new Set([
  'skirmish',
  'security_band',
]);

const MISSION_NEWS_KINDS: ReadonlySet<WorldNewsKind> = new Set(['mission']);

export function matchesCommandLogFilter(
  kind: WorldNewsKind,
  filter: CommandLogFilter,
  entry?: { kind: WorldNewsKind; params?: Record<string, string | number | boolean> }
): boolean {
  if (kind === 'takeover' && entry && entry.params?.scope !== 'nation') {
    return false;
  }
  if (filter === 'all') return true;
  if (filter === 'raid') return RAID_NEWS_KINDS.has(kind);
  if (filter === 'clash') return CLASH_NEWS_KINDS.has(kind);
  if (filter === 'mission') return MISSION_NEWS_KINDS.has(kind);
  if (filter === 'freelancer') return kind === 'freelancer';
  return true;
}

export function CommandLogTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [filter, setFilter] = useState<CommandLogFilter>('all');

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const newsCap = Math.max(0, Math.floor(lifeCfg.newsSize));

  const entries = useMemo(() => {
    const raw = pilot.worldNews ?? [];
    const capped =
      newsCap === 0
        ? []
        : raw.length > newsCap
          ? raw.slice(raw.length - newsCap)
          : raw;
    return [...capped]
      .reverse()
      .filter(
        (e) =>
          (e.kind !== 'takeover' || e.params?.scope === 'nation') &&
          matchesCommandLogFilter(e.kind, filter, e)
      );
  }, [pilot.worldNews, newsCap, filter]);

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="World log filter"
      >
        {LOG_FILTER_CHIPS.map((chip) => {
          const isActive = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`command-log-filter-${chip.id}`}
              onClick={() => setFilter(chip.id)}
              className={`min-h-[44px] md:min-h-[32px] px-3 py-1 rounded border text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-amber-500/20 border-amber-400/80 text-amber-200 font-semibold'
                  : 'bg-slate-900/75 border-slate-700/80 text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
              }`}
            >
              {t(chip.labelKey)}
            </button>
          );
        })}
      </div>

      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 min-w-0">
        {entries.length === 0 ? (
          <p className="text-xs text-slate-400">{t('command.log.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="command-log-list">
            {entries.map((entry, idx) => (
              <li
                key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                className="min-h-[44px] sm:min-h-0 flex items-center text-xs sm:text-sm text-slate-200 border-b border-slate-800/60 py-2 sm:py-0 sm:pb-2 first:pt-0 last:border-b-0 last:pb-0 break-words min-w-0"
              >
                <NewsLineWithBaseChips
                  entry={entry}
                  bands={lifeCfg.security.bands}
                  lang={lang}
                  t={t}
                  worldTime={adminConfig?.worldTime}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
