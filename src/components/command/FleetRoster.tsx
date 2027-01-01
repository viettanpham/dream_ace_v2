import {
  Anchor,
  Bird,
  Castle,
  ChevronRight,
  ChevronsUp,
  Crosshair,
  Feather,
  Flame,
  Gem,
  Heart,
  HeartPulse,
  Moon,
  Mountain,
  Navigation,
  Orbit,
  Radar,
  Rocket,
  Search,
  Shield,
  ShieldAlert,
  ShoppingCart,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Sunrise,
  Swords,
  Target,
  Tornado,
  UserRound,
  Warehouse,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type { FleetRole, FleetStatus } from '../../types/game';

export type RosterOwner = 'commander' | 'national';
export type RosterPlace =
  | 'battle'
  | 'escort'
  | 'base'
  | 'capital'
  | 'moving'
  | 'blocked';

export interface FleetRosterItem {
  id: string;
  name: string;
  owner: RosterOwner;
  role: FleetRole;
  status: FleetStatus;
  place: RosterPlace;
  /** Short place text, for example the base name or "3 ngày". */
  placeText: string;
  admiral: string;
  ready: number;
  total: number;
  max: number;
}

const ROLE_ICON: Record<FleetRole, LucideIcon> = {
  defend: Shield,
  assault: Crosshair,
  patrol: Radar,
  pirate: Skull,
  reserve: Anchor,
};

const PLACE_ORDER: RosterPlace[] = [
  'battle',
  'blocked',
  'escort',
  'moving',
  'base',
  'capital',
];

const PLACE_STYLE: Record<RosterPlace, { icon: LucideIcon; cls: string }> = {
  battle: { icon: Swords, cls: 'text-rose-200 border-rose-500/50 bg-rose-500/10' },
  blocked: { icon: ShieldAlert, cls: 'text-rose-200 border-rose-500/50 bg-rose-500/10' },
  escort: { icon: UserRound, cls: 'text-cyan-200 border-cyan-500/50 bg-cyan-500/10' },
  moving: { icon: Navigation, cls: 'text-amber-200 border-amber-500/50 bg-amber-500/10' },
  base: { icon: Warehouse, cls: 'text-emerald-200 border-emerald-500/50 bg-emerald-500/10' },
  capital: { icon: Anchor, cls: 'text-sky-200 border-sky-500/50 bg-sky-500/10' },
};

const OWNER_TILE: Record<RosterOwner, string> = {
  commander: 'border-amber-400/80 bg-amber-500/15 text-amber-300',
  national: 'border-sky-500/70 bg-sky-500/10 text-sky-300',
};

/** Own emblem per fleet name, so two rows never look the same. */
const NAME_EMBLEM: Record<string, LucideIcon> = {
  aegis: ShieldCheck,
  aurora: Sunrise,
  bastion: Castle,
  comet: Orbit,
  guardian: Shield,
  hope: Heart,
  lightspeed: Zap,
  nova: Sparkles,
  phoenix: Flame,
  rescue: HeartPulse,
  sniper: Target,
  tempest: Tornado,
  valkyrie: Feather,
  vanguard: ChevronsUp,
};
const SPARE_EMBLEMS: LucideIcon[] = [Star, Rocket, Gem, Moon, Mountain, Bird];
const EMBLEM_HUES = [0, 28, 50, 95, 150, 178, 205, 238, 270, 305, 332];

function shortName(name: string): string {
  return name.replace(/^(CMDR|VSS)-/, '');
}

function emblemOf(name: string): { Icon: LucideIcon; hue: number } {
  const key = plain(shortName(name));
  let h = 7;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const known = Object.keys(NAME_EMBLEM).indexOf(key);
  return {
    Icon: known >= 0 ? NAME_EMBLEM[key] : SPARE_EMBLEMS[h % SPARE_EMBLEMS.length],
    hue: EMBLEM_HUES[(known >= 0 ? known * 4 : h) % EMBLEM_HUES.length],
  };
}

export function FleetEmblem({ name, owner }: { name: string; owner: RosterOwner }) {
  const { Icon, hue } = emblemOf(name);
  return (
    <span
      className={`w-10 h-10 shrink-0 rounded border-2 inline-flex items-center justify-center ${
        owner === 'commander' ? 'border-amber-400' : 'border-sky-500'
      }`}
      style={{ backgroundColor: `hsl(${hue} 55% 20%)`, color: `hsl(${hue} 90% 78%)` }}
    >
      <Icon className="w-5 h-5" aria-hidden="true" />
    </span>
  );
}

/** Lowercase without Vietnamese marks, so "hong" finds "Hồng". */
function plain(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export interface FleetRosterProps {
  items: FleetRosterItem[];
  onOpen: (item: FleetRosterItem) => void;
  onBuyGear: (item: FleetRosterItem) => void;
}

export function FleetRoster({ items, onOpen, onBuyGear }: FleetRosterProps) {
  const { t } = useI18n();
  const [owner, setOwner] = useState<RosterOwner>('commander');
  const [place, setPlace] = useState<RosterPlace | 'all'>('all');
  const [query, setQuery] = useState('');

  const needle = plain(query.trim());
  const searching = needle.length > 0;
  const countOf = (o: RosterOwner) => items.filter((i) => i.owner === o).length;

  // A search looks in both owners, so a fleet is found whatever the open tab is.
  const pool = useMemo(
    () =>
      searching
        ? items.filter((i) =>
            plain(`${i.name} ${i.admiral} ${i.placeText}`).includes(needle)
          )
        : items.filter((i) => i.owner === owner),
    [items, owner, needle, searching]
  );
  const shown = place === 'all' ? pool : pool.filter((i) => i.place === place);
  const groups = PLACE_ORDER.map((p) => ({
    place: p,
    rows: shown.filter((i) => i.place === p),
  })).filter((g) => g.rows.length > 0);

  return (
    <section
      data-testid="fleet-roster"
      className="min-w-0 -mx-3.5 border-t border-slate-800"
    >
      <div className="p-2.5 sm:p-3 space-y-2 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div role="tablist" className="flex gap-1.5 w-full sm:w-auto sm:flex-1 min-w-0">
            {(['commander', 'national'] as const).map((o) => {
              const on = !searching && owner === o;
              return (
                <button
                  key={o}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  data-testid={`fleet-roster-owner-${o}`}
                  onClick={() => {
                    setOwner(o);
                    setPlace('all');
                    setQuery('');
                  }}
                  className={`flex-1 sm:flex-none min-w-0 min-h-[44px] px-2 sm:px-3 rounded border text-[13px] sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    on
                      ? OWNER_TILE[o]
                      : 'border-slate-700 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  {o === 'commander' ? (
                    <UserRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{t(`fleetRoster.owner.${o}` as TranslationKey)}</span>
                  <span className="font-mono-nums opacity-80">{countOf(o)}</span>
                </button>
              );
            })}
          </div>
          <label className="relative flex-1 min-w-[200px] sm:max-w-[300px]">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              data-testid="fleet-roster-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPlace('all');
              }}
              placeholder={t('fleetRoster.searchPlaceholder')}
              className="w-full min-h-[44px] pl-8 pr-10 rounded border border-slate-700 bg-slate-950 text-sm text-slate-100"
            />
            {searching && (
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
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={place === 'all'}
            onClick={() => setPlace('all')}
            className={`min-h-[36px] px-2.5 rounded border text-xs font-semibold cursor-pointer ${
              place === 'all'
                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                : 'border-slate-700 text-slate-300'
            }`}
          >
            {t('fleetRoster.all')} {pool.length}
          </button>
          {PLACE_ORDER.map((p) => {
            const n = pool.filter((i) => i.place === p).length;
            if (n === 0) return null;
            const Icon = PLACE_STYLE[p].icon;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={place === p}
                data-testid={`fleet-roster-place-${p}`}
                onClick={() => setPlace(place === p ? 'all' : p)}
                className={`min-h-[36px] px-2.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  place === p
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : PLACE_STYLE[p].cls
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {t(`fleetRoster.place.${p}` as TranslationKey)} {n}
              </button>
            );
          })}
        </div>
      </div>

      {groups.length === 0 && (
        <p className="p-4 text-sm text-slate-400">{t('fleetRoster.empty')}</p>
      )}

      {groups.map((g) => (
        <div key={g.place} data-testid={`fleet-roster-group-${g.place}`}>
          <h3 className="px-3 pt-2 pb-1 text-xs font-bold text-slate-400">
            {t(`fleetRoster.place.${g.place}` as TranslationKey)} ({g.rows.length})
          </h3>
          <ul>
            {g.rows.map((row) => {
              const RoleIcon = ROLE_ICON[row.role] ?? Shield;
              const pct = row.max > 0 ? Math.min(100, (row.total / row.max) * 100) : 0;
              const readyPct = row.max > 0 ? Math.min(100, (row.ready / row.max) * 100) : 0;
              const low = row.total === 0 || row.ready / Math.max(1, row.total) < 0.3;
              return (
                <li
                  key={row.id}
                  data-testid={`fleet-roster-row-${row.id}`}
                  className="flex items-center border-t border-slate-800/80 hover:bg-slate-800/40"
                >
                  <button
                    type="button"
                    onClick={() => onOpen(row)}
                    className="flex-1 min-w-0 min-h-[56px] py-1.5 pl-3 pr-2 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <FleetEmblem name={row.name} owner={row.owner} />
                    <span className="min-w-0 flex-1 sm:flex-none sm:w-[300px]">
                      <span className="flex items-baseline gap-1.5 min-w-0">
                        <span className="text-[15px] font-bold text-slate-50 truncate">
                          {shortName(row.name)}
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            row.owner === 'commander' ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {row.owner === 'commander' ? 'CMDR' : 'VSS'}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 text-xs text-slate-400 min-w-0">
                        <RoleIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t(`command.fleet.role.${row.role}` as TranslationKey)} · {row.admiral}</span>
                      </span>
                      <span className="block sm:hidden text-xs text-slate-300 truncate">
                        {row.placeText}
                      </span>
                    </span>
                    <span className="hidden sm:block flex-1 min-w-0 text-sm text-slate-200 truncate">
                      {row.placeText}
                    </span>
                    <span className="w-[74px] sm:w-[120px] shrink-0">
                      <span
                        className={`block text-right text-sm font-bold font-mono-nums ${
                          low ? 'text-rose-300' : 'text-slate-100'
                        }`}
                      >
                        {row.ready}/{row.total}
                        <span className="hidden sm:inline text-xs font-normal text-slate-400">
                          {' '}GEAR
                        </span>
                      </span>
                      <span className="mt-1 block h-1.5 rounded bg-slate-800 relative overflow-hidden">
                        <span
                          className="absolute inset-y-0 left-0 bg-amber-500/50"
                          style={{ width: `${pct}%` }}
                        />
                        <span
                          className="absolute inset-y-0 left-0 bg-emerald-400"
                          style={{ width: `${readyPct}%` }}
                        />
                      </span>
                    </span>
                  </button>
                  {row.owner === 'commander' && (
                    <button
                      type="button"
                      data-testid={`fleet-roster-buy-${row.id}`}
                      aria-label={t('fleetRoster.buyAria', { name: row.name })}
                      onClick={() => onBuyGear(row)}
                      className="min-h-[44px] min-w-[44px] sm:px-3 mr-1 rounded border border-amber-500/50 bg-amber-500/10 text-amber-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">{t('fleetRoster.buy')}</span>
                    </button>
                  )}
                  <ChevronRight
                    className="w-4 h-4 mr-2 text-slate-500 shrink-0"
                    aria-hidden="true"
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
