import { BtnIcon } from '../BtnIcon';
import { Award, ChevronDown, ChevronRight, Coins, ScrollText, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  queryFleetBattleLog,
  type FleetBattleLogFilters,
  type FleetBattleLogRow,
} from '../../engine/fleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type { FleetBattleType, Language, PilotAccount } from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';

export const BATTLE_LOG_PAGE_SIZE = 50;

export const FLEET_BATTLE_COLOR_CLASSES: readonly string[] = [
  'text-sky-300',
  'text-amber-300',
  'text-emerald-300',
  'text-violet-300',
  'text-cyan-300',
  'text-pink-300',
  'text-lime-300',
  'text-orange-300',
  'text-indigo-300',
  'text-teal-300',
  'text-fuchsia-300',
  'text-yellow-300',
];

const BATTLE_TYPE_ORDER: readonly FleetBattleType[] = [
  'defend',
  'attack',
  'patrol',
  'pirate',
  'escort',
  'open_road',
  'other',
];

/** Deterministic readable dark-theme text colour per fleetId (same across rows & reloads). */
export function getFleetBattleColorClass(fleetId: string): string {
  const key = (fleetId || '').trim();
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % FLEET_BATTLE_COLOR_CLASSES.length;
  return FLEET_BATTLE_COLOR_CLASSES[idx];
}

export function formatBattleNum(value: number, lang: Language): string {
  const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  return safe.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
}

export interface BattleRewardChipsProps {
  cr: number;
  wp: number;
  exp: number;
  lang: Language;
  prefix?: string;
}

/** CR (Coins/amber), WP (Award/purple), EXP (Sparkles/sky) — each with its own icon and colour. */
export function BattleRewardChips({
  cr,
  wp,
  exp,
  lang,
  prefix = '',
}: BattleRewardChipsProps) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-nums text-xs">
      <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
        <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
        <span>
          {prefix}
          {formatBattleNum(cr, lang)} CR
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-purple-300 whitespace-nowrap">
        <Award className="w-3.5 h-3.5 text-purple-400 shrink-0" aria-hidden="true" />
        <span>
          {prefix}
          {formatBattleNum(wp, lang)} WP
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-sky-300 whitespace-nowrap">
        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        <span>
          {prefix}
          {formatBattleNum(exp, lang)} EXP
        </span>
      </span>
    </span>
  );
}

export function BattleResultLabel({ won }: { won: boolean | null }) {
  const { t } = useI18n();
  if (won === true) {
    return (
      <span className="font-bold text-emerald-300 whitespace-nowrap">
        {t('command.cmdr.battleLog.result.win')}
      </span>
    );
  }
  if (won === false) {
    return (
      <span className="font-bold text-rose-300 whitespace-nowrap">
        {t('command.cmdr.battleLog.result.loss')}
      </span>
    );
  }
  return (
    <span className="font-semibold text-slate-400 whitespace-nowrap">
      {t('command.cmdr.battleLog.result.unknown')}
    </span>
  );
}

export function battleTypeLabelKey(type: FleetBattleType): TranslationKey {
  return `command.cmdr.battleLog.type.${type}` as TranslationKey;
}

export interface BattleLogCardListProps {
  rows: readonly FleetBattleLogRow[];
  hideFleet?: boolean;
  testIdPrefix?: string;
}

export function BattleLogCardList({
  rows,
  hideFleet = false,
  testIdPrefix = 'cmdr-battle-log-card',
}: BattleLogCardListProps) {
  const { lang, t } = useI18n();
  return (
    <ul className="space-y-2 min-w-0">
      {rows.map((row, idx) => {
        const fleetColor = getFleetBattleColorClass(row.fleetId);
        return (
          <li
            key={`${row.day}-${row.fleetId}-${row.baseId}-${row.battleType}-${idx}`}
            data-testid={`${testIdPrefix}-${idx}`}
            className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 text-xs min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <span className="font-mono-nums text-slate-300 whitespace-nowrap">
                  {t('command.cmdr.battleLog.dayValue', { day: row.day })}
                </span>
                {!hideFleet && (
                  <span
                    data-testid="cmdr-battle-log-fleet-name"
                    data-fleet-id={row.fleetId}
                    className={`font-semibold break-words ${fleetColor}`}
                  >
                    {row.fleetName}
                  </span>
                )}
              </div>
              <BattleResultLabel won={row.won} />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-300 min-w-0">
              <span>{t(battleTypeLabelKey(row.battleType))}</span>
              {row.taskForceName && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-200 break-words">
                    {row.taskForceName}
                  </span>
                </>
              )}
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              {row.baseId ? (
                <BaseLinkChip sectorId={row.baseId} />
              ) : (
                <span className="text-slate-500">
                  {t('command.cmdr.battleLog.noBase')}
                </span>
              )}
            </div>

            <div className="pt-0.5 min-w-0">
              <BattleRewardChips
                cr={row.cr}
                wp={row.wp}
                exp={row.exp}
                lang={lang}
                prefix="+"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface BattleLogTableProps {
  rows: readonly FleetBattleLogRow[];
  hideFleet?: boolean;
  testIdPrefix?: string;
}

export function BattleLogTable({
  rows,
  hideFleet = false,
  testIdPrefix = 'cmdr-battle-log-row',
}: BattleLogTableProps) {
  const { lang, t } = useI18n();
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-800/90">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-slate-950/90 text-[11px] uppercase tracking-wide text-slate-400">
          <tr>
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.day')}
            </th>
            {!hideFleet && (
              <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
                {t('command.cmdr.battleLog.col.fleet')}
              </th>
            )}
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.team')}
            </th>
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.type')}
            </th>
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.base')}
            </th>
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.result')}
            </th>
            <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
              {t('command.cmdr.battleLog.col.rewards')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/80 bg-slate-900/40">
          {rows.map((row, idx) => {
            const fleetColor = getFleetBattleColorClass(row.fleetId);
            return (
              <tr
                key={`${row.day}-${row.fleetId}-${row.baseId}-${row.battleType}-${idx}`}
                data-testid={`${testIdPrefix}-${idx}`}
                className="hover:bg-slate-800/40"
              >
                <td className="py-2 px-2.5 font-mono-nums text-slate-300 whitespace-nowrap">
                  {row.day}
                </td>
                {!hideFleet && (
                  <td className="py-2 px-2.5 font-semibold whitespace-nowrap">
                    <span
                      data-testid="cmdr-battle-log-fleet-name"
                      data-fleet-id={row.fleetId}
                      className={fleetColor}
                    >
                      {row.fleetName}
                    </span>
                  </td>
                )}
                <td className="py-2 px-2.5 text-slate-200 whitespace-nowrap">
                  {row.taskForceName || (
                    <span className="text-slate-500">
                      {t('command.cmdr.battleLog.noTeam')}
                    </span>
                  )}
                </td>
                <td className="py-2 px-2.5 text-slate-200 whitespace-nowrap">
                  {t(battleTypeLabelKey(row.battleType))}
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap">
                  {row.baseId ? (
                    <BaseLinkChip sectorId={row.baseId} />
                  ) : (
                    <span className="text-slate-500">
                      {t('command.cmdr.battleLog.noBase')}
                    </span>
                  )}
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap">
                  <BattleResultLabel won={row.won} />
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap">
                  <BattleRewardChips
                    cr={row.cr}
                    wp={row.wp}
                    exp={row.exp}
                    lang={lang}
                    prefix="+"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export interface CommandCmdrBattleLogProps {
  pilot: PilotAccount;
  /** Optional external jump trigger (from fleet detail "Xem tất cả"). */
  openRequest?: { seq: number; fleetId: string } | null;
  defaultOpen?: boolean;
}

export function CommandCmdrBattleLog({
  pilot,
  openRequest = null,
  defaultOpen = false,
}: CommandCmdrBattleLogProps) {
  const { lang, t } = useI18n();
  const sectionRef = useRef<HTMLElement | null>(null);

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [fleetFilter, setFleetFilter] = useState('');
  const [taskForceFilter, setTaskForceFilter] = useState('');
  const [baseFilter, setBaseFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<FleetBattleType | ''>('');
  const [outcomeFilter, setOutcomeFilter] = useState<'' | 'win' | 'loss'>('');
  const [visibleCount, setVisibleCount] = useState(BATTLE_LOG_PAGE_SIZE);

  useEffect(() => {
    if (!openRequest || openRequest.seq <= 0) return;
    setFleetFilter(openRequest.fleetId);
    setTaskForceFilter('');
    setBaseFilter('');
    setTypeFilter('');
    setOutcomeFilter('');
    setVisibleCount(BATTLE_LOG_PAGE_SIZE);
    setIsOpen(true);
    if (typeof sectionRef.current?.scrollIntoView === 'function') {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [openRequest]);

  const allResult = useMemo(() => queryFleetBattleLog(pilot), [pilot]);

  const filterOptions = useMemo(() => {
    const fleetMap = new Map<string, string>();
    for (const f of pilot.fleets?.ally ?? []) {
      if (f.kind === 'commander') {
        fleetMap.set(f.id, f.name);
      }
    }
    const tfSet = new Set<string>();
    const baseSet = new Set<string>();
    for (const row of allResult.rows) {
      if (row.fleetId && !fleetMap.has(row.fleetId)) {
        fleetMap.set(row.fleetId, row.fleetName || row.fleetId);
      }
      if (row.taskForceName) tfSet.add(row.taskForceName);
      if (row.baseId) baseSet.add(row.baseId);
    }
    const fleets = Array.from(fleetMap.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], lang === 'vi' ? 'vi' : 'en')
    );
    const taskForces = Array.from(tfSet).sort((a, b) =>
      a.localeCompare(b, lang === 'vi' ? 'vi' : 'en')
    );
    const bases = Array.from(baseSet).sort((a, b) =>
      safeGetSectorDisplayName(lang, a).localeCompare(
        safeGetSectorDisplayName(lang, b),
        lang === 'vi' ? 'vi' : 'en'
      )
    );
    return { fleets, taskForces, bases };
  }, [allResult.rows, pilot.fleets?.ally, lang]);

  const activeFilters = useMemo<FleetBattleLogFilters>(() => {
    const f: FleetBattleLogFilters = {};
    if (fleetFilter) f.fleetId = fleetFilter;
    if (taskForceFilter) f.taskForceName = taskForceFilter;
    if (baseFilter) f.baseId = baseFilter;
    if (typeFilter) f.battleType = typeFilter;
    if (outcomeFilter === 'win') f.won = true;
    else if (outcomeFilter === 'loss') f.won = false;
    return f;
  }, [fleetFilter, taskForceFilter, baseFilter, typeFilter, outcomeFilter]);

  const filteredResult = useMemo(
    () => queryFleetBattleLog(pilot, activeFilters),
    [pilot, activeFilters]
  );

  const hasAnyFilter = Boolean(
    fleetFilter || taskForceFilter || baseFilter || typeFilter || outcomeFilter
  );

  const resetPaging = () => setVisibleCount(BATTLE_LOG_PAGE_SIZE);
  const clearFilters = () => {
    setFleetFilter('');
    setTaskForceFilter('');
    setBaseFilter('');
    setTypeFilter('');
    setOutcomeFilter('');
    resetPaging();
  };

  const shownRows = filteredResult.rows.slice(0, visibleCount);
  const remaining = Math.max(0, filteredResult.rows.length - shownRows.length);

  return (
    <section
      ref={sectionRef}
      data-testid="cmdr-battle-log-section"
      className="rounded-lg border border-slate-800 bg-slate-900/75 overflow-hidden min-w-0"
    >
      <button
        type="button"
        data-testid="cmdr-battle-log-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 cursor-pointer min-w-0"
      >
        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-100 min-w-0">
          <ScrollText
            className="w-4 h-4 shrink-0 text-amber-300"
            aria-hidden="true"
          />
          <span className="truncate">
            {t('command.cmdr.battleLog.titleCount', {
              count: formatBattleNum(allResult.rows.length, lang),
            })}
          </span>
        </span>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div
          data-testid="cmdr-battle-log-body"
          className="border-t border-slate-800/80 p-3.5 space-y-3 min-w-0"
        >
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
            <label className="flex flex-col gap-1 text-[11px] text-slate-300 min-w-0">
              <span>{t('command.cmdr.battleLog.filter.fleet')}</span>
              <select
                data-testid="cmdr-battle-log-filter-fleet"
                value={fleetFilter}
                onChange={(e) => {
                  setFleetFilter(e.target.value);
                  resetPaging();
                }}
                className="min-h-[44px] md:min-h-[34px] w-full rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                <option value="">{t('command.cmdr.battleLog.filter.all')}</option>
                {filterOptions.fleets.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300 min-w-0">
              <span>{t('command.cmdr.battleLog.filter.taskForce')}</span>
              <select
                data-testid="cmdr-battle-log-filter-team"
                value={taskForceFilter}
                onChange={(e) => {
                  setTaskForceFilter(e.target.value);
                  resetPaging();
                }}
                className="min-h-[44px] md:min-h-[34px] w-full rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                <option value="">{t('command.cmdr.battleLog.filter.all')}</option>
                {filterOptions.taskForces.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300 min-w-0">
              <span>{t('command.cmdr.battleLog.filter.base')}</span>
              <select
                data-testid="cmdr-battle-log-filter-base"
                value={baseFilter}
                onChange={(e) => {
                  setBaseFilter(e.target.value);
                  resetPaging();
                }}
                className="min-h-[44px] md:min-h-[34px] w-full rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                <option value="">{t('command.cmdr.battleLog.filter.all')}</option>
                {filterOptions.bases.map((baseId) => (
                  <option key={baseId} value={baseId}>
                    {safeGetSectorDisplayName(lang, baseId)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300 min-w-0">
              <span>{t('command.cmdr.battleLog.filter.type')}</span>
              <select
                data-testid="cmdr-battle-log-filter-type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as FleetBattleType | '');
                  resetPaging();
                }}
                className="min-h-[44px] md:min-h-[34px] w-full rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                <option value="">{t('command.cmdr.battleLog.filter.all')}</option>
                {BATTLE_TYPE_ORDER.map((bt) => (
                  <option key={bt} value={bt}>
                    {t(battleTypeLabelKey(bt))}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300 min-w-0">
              <span>{t('command.cmdr.battleLog.filter.outcome')}</span>
              <select
                data-testid="cmdr-battle-log-filter-outcome"
                value={outcomeFilter}
                onChange={(e) => {
                  setOutcomeFilter(e.target.value as '' | 'win' | 'loss');
                  resetPaging();
                }}
                className="min-h-[44px] md:min-h-[34px] w-full rounded border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
              >
                <option value="">{t('command.cmdr.battleLog.filter.all')}</option>
                <option value="win">{t('command.cmdr.battleLog.result.win')}</option>
                <option value="loss">{t('command.cmdr.battleLog.result.loss')}</option>
              </select>
            </label>
          </div>

          {/* Totals + Clear */}
          <div
            data-testid="cmdr-battle-log-totals"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 min-w-0"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                {t('command.cmdr.battleLog.totalsLabel', {
                  count: formatBattleNum(filteredResult.rows.length, lang),
                })}
              </span>
              <BattleRewardChips
                cr={filteredResult.totals.cr}
                wp={filteredResult.totals.wp}
                exp={filteredResult.totals.exp}
                lang={lang}
              />
            </div>

            {hasAnyFilter && (
              <button data-tone="stop"
                type="button"
                data-testid="cmdr-battle-log-clear-filters"
                onClick={clearFilters}
                className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              ><BtnIcon n="remove" gap />
                {t('command.cmdr.battleLog.clearFilters')}
              </button>
            )}
          </div>

          {/* Rows / Empty State */}
          {shownRows.length === 0 ? (
            <p
              data-testid="cmdr-battle-log-empty"
              className="rounded-lg border border-slate-800/80 bg-slate-950/40 px-3 py-4 text-xs text-slate-400 text-center"
            >
              {hasAnyFilter
                ? t('command.cmdr.battleLog.emptyFiltered')
                : t('command.cmdr.battleLog.emptyAll')}
            </p>
          ) : (
            <>
              <div className="hidden md:block">
                <BattleLogTable rows={shownRows} />
              </div>
              <div className="md:hidden">
                <BattleLogCardList rows={shownRows} />
              </div>
              {remaining > 0 && (
                <div className="flex justify-center pt-1">
                  <button data-tone="see"
                    type="button"
                    data-testid="cmdr-battle-log-show-more"
                    onClick={() =>
                      setVisibleCount((n) => n + BATTLE_LOG_PAGE_SIZE)
                    }
                    className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
                  ><BtnIcon n="see" gap />
                    {t('command.cmdr.battleLog.showMore', {
                      remaining: formatBattleNum(remaining, lang),
                    })}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
