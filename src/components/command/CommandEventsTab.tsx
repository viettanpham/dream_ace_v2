import { CalendarClock, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_EVENT_TIMEZONE } from '../../data/events';
import { getEventStartGate, getWorldMonthsPhase } from '../../engine/events';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent, Language } from '../../types/game';
import {
  formatDurationHuman,
  formatEventModifiersWords,
  formatEventRemainingText,
  formatEventWorldDays,
  getEventCatalogIcon,
  getEventDisplayStatus,
  getEventLocalizedName,
  getMsUntilUpcomingStart,
} from '../../utils/eventUi';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';

interface UpcomingEntry {
  event: GameEvent;
  msUntil: number | null;
  waitText: string;
}

function formatUpcomingWaitText(
  ev: GameEvent,
  msUntil: number | null,
  worldDay: number,
  daysPerMonth: number,
  paused: boolean,
  lang: Language,
  showAdditionalInfo: boolean
): string {
  let worldDaysUntil: number | null = null;
  if (ev.duration.kind === 'worldMonths') {
    worldDaysUntil = getWorldMonthsPhase(
      ev.duration,
      worldDay,
      daysPerMonth
    ).daysUntilStart;
  } else if (
    typeof ev.startAfterMonths === 'number' &&
    Number.isFinite(ev.startAfterMonths) &&
    ev.startAfterMonths > 0
  ) {
    const gate = getEventStartGate(ev, worldDay, daysPerMonth);
    if (gate.waiting) {
      worldDaysUntil = gate.daysUntilStart;
    }
  }

  if (worldDaysUntil !== null) {
    const gamePart = formatEventWorldDays(worldDaysUntil, daysPerMonth, lang);
    const tail = paused
      ? lang === 'vi'
        ? '(đồng hồ đang dừng)'
        : '(clock paused)'
      : showAdditionalInfo
        ? lang === 'vi'
          ? `(≈ ${formatDurationHuman(msUntil ?? 0, lang)} thật)`
          : `(≈ ${formatDurationHuman(msUntil ?? 0, lang)} real)`
        : '';
    return tail ? `${gamePart} ${tail}` : gamePart;
  }

  if (msUntil !== null) {
    return formatDurationHuman(msUntil, lang);
  }

  return '';
}

export function CommandEventsTab() {
  const { t, lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const showAdditionalInfo = useShowAdditionalInfo();
  const [eventNowMs, setEventNowMs] = useState(() => Date.now());
  const [endedOpen, setEndedOpen] = useState(false);

  // Single 1-second timer for the whole tab (cleaned up on unmount)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setEventNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const eventTimezone = adminConfig.eventTimezone ?? DEFAULT_EVENT_TIMEZONE;
  const worldDay = pilot.worldClock?.worldDay ?? 0;
  const paused = Boolean(pilot.worldClock?.paused);

  const { running, upcoming, ended, nextUpcoming } = useMemo(() => {
    const worldTime = sanitizeWorldTimeConfig(adminConfig.worldTime);
    const daysPerMonth = worldTime.daysPerMonth;
    const ctx = { pilot, adminConfig, nowMs: eventNowMs, worldDay };

    const runningList: GameEvent[] = [];
    const upcomingList: UpcomingEntry[] = [];
    const endedList: GameEvent[] = [];

    for (const ev of adminConfig.events ?? []) {
      const status = getEventDisplayStatus(ev, ctx, eventNowMs);
      if (status === 'disabled') continue;
      if (status === 'running') {
        runningList.push(ev);
      } else if (status === 'upcoming') {
        const msUntil = getMsUntilUpcomingStart(ev, ctx, eventNowMs);
        const waitText = formatUpcomingWaitText(
          ev,
          msUntil,
          worldDay,
          daysPerMonth,
          paused,
          lang,
          showAdditionalInfo
        );
        upcomingList.push({ event: ev, msUntil, waitText });
      } else if (status === 'expired') {
        endedList.push(ev);
      }
    }

    runningList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
    upcomingList.sort((a, b) => {
      const aMs = a.msUntil ?? Number.POSITIVE_INFINITY;
      const bMs = b.msUntil ?? Number.POSITIVE_INFINITY;
      if (aMs !== bMs) return aMs - bMs;
      if (b.event.priority !== a.event.priority) {
        return b.event.priority - a.event.priority;
      }
      return a.event.id.localeCompare(b.event.id);
    });
    endedList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));

    const nextEntry =
      upcomingList.find((item) => item.msUntil !== null && item.waitText) ?? null;

    return {
      running: runningList,
      upcoming: upcomingList,
      ended: endedList,
      nextUpcoming: nextEntry,
    };
  }, [adminConfig, pilot, eventNowMs, worldDay, paused, lang, showAdditionalInfo]);

  const hasAny = running.length > 0 || upcoming.length > 0 || ended.length > 0;

  if (!hasAny) {
    return (
      <div
        data-testid="command-events-tab"
        className="min-w-0 py-4 text-xs sm:text-sm text-slate-400"
      >
        <span data-testid="command-events-empty">{t('command.events.empty')}</span>
      </div>
    );
  }

  return (
    <div data-testid="command-events-tab" className="space-y-4 min-w-0">
      {nextUpcoming && (
        <div
          data-testid="command-events-next-line"
          className="px-3 py-2 rounded-lg border border-sky-500/30 bg-sky-500/10 text-xs sm:text-sm text-sky-200 flex items-start gap-2 min-w-0"
        >
          <CalendarClock className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />
          <span className="min-w-0 break-words">
            {t('command.events.nextLine', {
              name: getEventLocalizedName(nextUpcoming.event, lang),
              wait: nextUpcoming.waitText,
            })}
          </span>
        </div>
      )}

      {running.length > 0 && (
        <section
          data-testid="command-events-group-running"
          className="space-y-2.5 min-w-0"
        >
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {t('command.events.running', { count: running.length })}
            </span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            {running.map((ev) => {
              const icon = getEventCatalogIcon(ev.iconId);
              const remText = formatEventRemainingText(
                ev,
                pilot.eventState,
                lang,
                eventNowMs,
                eventTimezone,
                { pilot, adminConfig, showAdditionalInfo }
              );
              const showCycleLine =
                showAdditionalInfo &&
                ev.duration.kind === 'worldMonths' &&
                (ev.duration.cooldownMonths > 0 || ev.duration.repeat === false);

              return (
                <article
                  key={ev.id}
                  data-testid={`command-event-running-${ev.id}`}
                  className="p-3 rounded-lg border border-slate-800 bg-slate-900/75 space-y-1 min-w-0 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="material-symbols-outlined text-[18px] leading-none shrink-0 select-none"
                        style={{ color: icon.color }}
                        aria-hidden="true"
                      >
                        {icon.symbol}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                        {getEventLocalizedName(ev, lang)}
                      </span>
                    </div>
                    {ev.winOnly === true && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 shrink-0">
                        {t('eventUi.winOnlyTag')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-amber-200/90 break-words">
                    {formatEventModifiersWords(ev.modifiers, lang)}
                  </div>
                  {remText && (
                    <div
                      data-testid={`command-event-running-rem-${ev.id}`}
                      className="text-[11px] text-slate-300 break-words"
                    >
                      {remText}
                    </div>
                  )}
                  {showCycleLine && ev.duration.kind === 'worldMonths' && (
                    <div
                      data-testid={`command-event-running-cycle-${ev.id}`}
                      className="text-[11px] text-slate-400 break-words"
                    >
                      {t('eventUi.cycleLine', {
                        active: ev.duration.activeMonths,
                        cooldown: ev.duration.cooldownMonths,
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section
          data-testid="command-events-group-upcoming"
          className="space-y-2.5 min-w-0"
        >
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5 min-w-0">
            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {t('command.events.upcoming', { count: upcoming.length })}
            </span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            {upcoming.map(({ event: ev, waitText }) => {
              const icon = getEventCatalogIcon(ev.iconId);
              return (
                <article
                  key={ev.id}
                  data-testid={`command-event-upcoming-${ev.id}`}
                  className="p-3 rounded-lg border border-slate-800/80 bg-slate-950/65 space-y-1 min-w-0 overflow-hidden"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="material-symbols-outlined text-[16px] leading-none shrink-0 select-none"
                      style={{ color: icon.color }}
                      aria-hidden="true"
                    >
                      {icon.symbol}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                      {getEventLocalizedName(ev, lang)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 break-words">
                    {formatEventModifiersWords(ev.modifiers, lang)}
                  </div>
                  {waitText && (
                    <div
                      data-testid={`command-event-upcoming-wait-${ev.id}`}
                      className="text-[11px] text-sky-300 break-words"
                    >
                      {t('command.events.startsIn', { wait: waitText })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {ended.length > 0 && (
        <section
          data-testid="command-events-group-ended"
          className="space-y-2.5 min-w-0"
        >
          <button
            type="button"
            data-testid="command-events-ended-toggle"
            aria-expanded={endedOpen}
            onClick={() => setEndedOpen((prev) => !prev)}
            className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/50 hover:bg-slate-900/80 text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 cursor-pointer min-w-0"
          >
            {endedOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">
              {t('command.events.ended', { count: ended.length })}
            </span>
          </button>
          {endedOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
              {ended.map((ev) => (
                <article
                  key={ev.id}
                  data-testid={`command-event-ended-${ev.id}`}
                  className="p-3 rounded-lg border border-slate-800/60 bg-slate-950/40 space-y-1 min-w-0 overflow-hidden opacity-75"
                >
                  <div className="text-xs sm:text-sm font-semibold text-slate-400 truncate">
                    {getEventLocalizedName(ev, lang)}
                  </div>
                  <div className="text-xs text-slate-500 break-words">
                    {formatEventModifiersWords(ev.modifiers, lang)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
