import {
  AlertTriangle,
  Building2,
  ChevronRight,
  List,
  Rocket,
  Search,
  Shield,
  Skull,
  Swords,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type { BaseFaction } from '../types/game';

export type BaseFinderFlag = 'attack' | 'contested' | 'pirate';

export interface BaseFinderItem {
  id: string;
  name: string;
  typeText: string;
  level: number;
  faction: BaseFaction;
  flags: BaseFinderFlag[];
  canFight: boolean;
  glyph: ReactNode;
}

type Filter = 'todo' | 'mine' | 'enemy' | 'all';

const FILTER_LOOK: Record<Filter, { Icon: LucideIcon; cls: string }> = {
  todo: { Icon: Swords, cls: 'border-orange-400/70 bg-orange-500/15 text-orange-200' },
  mine: { Icon: Shield, cls: 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200' },
  enemy: { Icon: Skull, cls: 'border-rose-400/70 bg-rose-500/15 text-rose-200' },
  all: { Icon: List, cls: 'border-sky-400/70 bg-sky-500/15 text-sky-200' },
};

const FLAG_LOOK: Record<BaseFinderFlag, { Icon: LucideIcon; cls: string }> = {
  attack: { Icon: AlertTriangle, cls: 'border-red-500/70 bg-red-500/20 text-red-200' },
  contested: { Icon: Swords, cls: 'border-orange-400/70 bg-orange-500/15 text-orange-200' },
  pirate: { Icon: Skull, cls: 'border-fuchsia-400/70 bg-fuchsia-500/15 text-fuchsia-200' },
};

const TILE: Record<BaseFaction, string> = {
  allied: 'border-emerald-400 bg-emerald-500/15',
  hostile: 'border-rose-400 bg-rose-500/15',
  neutral: 'border-amber-400 bg-amber-500/15',
};

const PAGE = 6;

function plain(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const matches = (i: BaseFinderItem, f: Filter): boolean =>
  f === 'all' ||
  (f === 'todo' && i.flags.length > 0) ||
  (f === 'mine' && i.faction === 'allied') ||
  (f === 'enemy' && i.faction !== 'allied');

export function MapBaseFinder({
  items,
  onSelect,
  onEnter,
}: {
  items: BaseFinderItem[];
  onSelect: (id: string) => void;
  onEnter: (id: string) => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>(() =>
    items.some((i) => i.flags.length > 0) ? 'todo' : 'mine'
  );
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const needle = plain(query.trim());
  const found = useMemo(
    () =>
      needle
        ? items.filter((i) => plain(`${i.name} ${i.typeText}`).includes(needle))
        : items.filter((i) => matches(i, filter)),
    [items, needle, filter]
  );

  return (
    <section
      data-testid="map-base-finder"
      className="rounded-lg border border-slate-700 bg-slate-900/80 min-w-0"
    >
      <div className="p-2.5 flex flex-wrap items-center gap-2 border-b border-slate-800">
        <div className="grid grid-cols-4 gap-1.5 w-full sm:w-auto">
          {(['todo', 'mine', 'enemy', 'all'] as const).map((f) => {
            const { Icon, cls } = FILTER_LOOK[f];
            const on = !needle && filter === f;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                data-testid={`map-finder-${f}`}
                onClick={() => {
                  setFilter(f);
                  setQuery('');
                  setLimit(PAGE);
                }}
                className={`min-h-[44px] px-1.5 sm:px-3 rounded border text-xs font-bold flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 cursor-pointer whitespace-nowrap ${
                  on ? `${cls} ring-1 ring-current` : 'border-slate-700 text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t(`mapFinder.${f}` as TranslationKey)}{' '}
                  {items.filter((i) => matches(i, f)).length}
                </span>
              </button>
            );
          })}
        </div>
        <label className="relative flex-1 min-w-[180px]">
          <Search
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            data-testid="map-finder-search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={t('mapFinder.search')}
            className="w-full min-h-[44px] pl-8 pr-10 rounded border border-slate-700 bg-slate-950 text-sm text-slate-100"
          />
          {needle && (
            <button
              type="button"
              aria-label={t('fleetRoster.clearSearch')}
              onClick={() => setQuery('')}
              className="absolute right-0 top-0 w-10 h-full inline-flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </label>
      </div>

      {found.length === 0 && (
        <p className="p-3 text-sm text-slate-400">{t('mapFinder.empty')}</p>
      )}
      <ul className="grid grid-cols-1 lg:grid-cols-2">
        {found.slice(0, limit).map((i) => (
          <li
            key={i.id}
            data-testid={`map-finder-row-${i.id}`}
            className="flex items-center gap-2 pr-2 border-b border-slate-800/80 hover:bg-slate-800/40 min-w-0"
          >
            <button
              type="button"
              onClick={() => onSelect(i.id)}
              className="flex-1 min-w-0 min-h-[56px] pl-2.5 flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span
                className={`w-10 h-10 shrink-0 rounded border-2 inline-flex items-center justify-center ${TILE[i.faction]}`}
              >
                {i.glyph}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-slate-50 truncate">
                  {i.name}
                </span>
                <span className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
                  <span className="truncate">
                    {i.typeText} · Lv{i.level}
                  </span>
                  {i.flags.map((f) => {
                    const { Icon, cls } = FLAG_LOOK[f];
                    return (
                      <span
                        key={f}
                        className={`inline-flex items-center gap-1 px-1.5 rounded border text-[11px] font-semibold whitespace-nowrap ${cls}`}
                      >
                        <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {t(`mapFinder.flag.${f}` as TranslationKey)}
                      </span>
                    );
                  })}
                </span>
              </span>
            </button>
            {i.canFight ? (
              <button
                type="button"
                data-tone="attack"
                onClick={() => onSelect(i.id)}
                className="min-h-[44px] px-3 rounded inline-flex items-center gap-1.5 text-xs shrink-0 cursor-pointer"
              >
                <Rocket className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t('mapFinder.fight')}
              </button>
            ) : i.faction === 'allied' ? (
              <button
                type="button"
                data-tone="see"
                onClick={() => onEnter(i.id)}
                className="min-h-[44px] px-3 rounded inline-flex items-center gap-1.5 text-xs shrink-0 cursor-pointer"
              >
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t('mapFinder.enter')}
              </button>
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            )}
          </li>
        ))}
      </ul>
      {found.length > limit && (
        <button
          type="button"
          data-tone="see"
          data-testid="map-finder-more"
          onClick={() => setLimit((n) => n + 16)}
          className="m-2 min-h-[44px] px-4 rounded inline-flex items-center gap-1.5 text-xs cursor-pointer"
        >
          <List className="w-4 h-4 shrink-0" aria-hidden="true" />
          {t('mapFinder.more', { n: found.length - limit })}
        </button>
      )}
    </section>
  );
}
