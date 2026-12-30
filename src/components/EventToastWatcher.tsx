import { useEffect, useRef, useState } from 'react';
import { getActiveEvents } from '../engine/events';
import { sanitizeNoticeDurationSec } from '../engine/migration';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type { GameEvent } from '../types/game';
import { getBannerBackground } from '../utils/bannerStyle';

export const EVENT_TOAST_MAX_QUEUED = 3;

export interface EventToastItem {
  key: string;
  eventId: string;
  kind: 'start' | 'end' | 'system';
  nameVi: string;
  nameEn: string;
}

/**
 * Watches active events across adminConfig/pilot changes and 30s ticks.
 * - Never fires on initial mount for events already active.
 * - Queues start/end and system toasts during an active battle and shows after battle ends.
 * - Caps queue at 3 items, dropping the oldest on overflow.
 */
export function EventToastWatcher() {
  const { lang, t } = useI18n();
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const systemToastQueue = useGameStore((s) => s.systemToastQueue);
  const consumeSystemToasts = useGameStore((s) => s.consumeSystemToasts);
  const dismissSec = sanitizeNoticeDurationSec(adminConfig.noticeDurationSec);
  const bannerOpacityPct = adminConfig.ui?.bannerOpacityPct;

  const isBattleActive =
    screen === 'BATTLE' && Boolean(battle && !battle.summary);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [queue, setQueue] = useState<EventToastItem[]>([]);
  const [visibleToast, setVisibleToast] = useState<EventToastItem | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(dismissSec);

  const prevActiveIdsRef = useRef<Set<string> | null>(null);
  const prevEventsMapRef = useRef<Map<string, GameEvent>>(new Map());
  const seqRef = useRef(0);

  // Refresh time every 30s (cleaned up on unmount) and on battle end
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const prevBattleActiveRef = useRef(isBattleActive);
  useEffect(() => {
    if (prevBattleActiveRef.current && !isBattleActive) {
      setNowMs(Date.now());
    }
    prevBattleActiveRef.current = isBattleActive;
  }, [isBattleActive]);

  useEffect(() => {
    const allEvents = adminConfig.events ?? [];
    const activeEvents = getActiveEvents(
      {
        pilot,
        adminConfig,
        nowMs,
        worldDay: pilot.worldClock?.worldDay,
      },
      nowMs
    );
    const currentIds = new Set(activeEvents.map((e) => e.id));
    const currentMap = new Map<string, GameEvent>();
    for (const ev of allEvents) {
      currentMap.set(ev.id, ev);
    }

    if (prevActiveIdsRef.current === null) {
      prevActiveIdsRef.current = currentIds;
      prevEventsMapRef.current = currentMap;
      return;
    }

    const prevIds = prevActiveIdsRef.current;
    const prevMap = prevEventsMapRef.current;
    const additions: EventToastItem[] = [];

    for (const ev of activeEvents) {
      if (!prevIds.has(ev.id)) {
        seqRef.current += 1;
        additions.push({
          key: `start:${ev.id}:${seqRef.current}`,
          eventId: ev.id,
          kind: 'start',
          nameVi: ev.nameVi,
          nameEn: ev.nameEn,
        });
      }
    }

    for (const prevId of prevIds) {
      if (!currentIds.has(prevId)) {
        const ev = currentMap.get(prevId) ?? prevMap.get(prevId);
        if (ev) {
          seqRef.current += 1;
          additions.push({
            key: `end:${ev.id}:${seqRef.current}`,
            eventId: ev.id,
            kind: 'end',
            nameVi: ev.nameVi,
            nameEn: ev.nameEn,
          });
        }
      }
    }

    prevActiveIdsRef.current = currentIds;
    prevEventsMapRef.current = currentMap;

    if (additions.length > 0) {
      setQueue((prev) => {
        const combined = [...prev, ...additions];
        return combined.length > EVENT_TOAST_MAX_QUEUED
          ? combined.slice(combined.length - EVENT_TOAST_MAX_QUEUED)
          : combined;
      });
    }
  }, [adminConfig, pilot, nowMs]);

  useEffect(() => {
    if (systemToastQueue.length === 0) return;
    const additions: EventToastItem[] = systemToastQueue.map((item) => {
      seqRef.current += 1;
      return {
        key: `sys:${item.id}:${seqRef.current}`,
        eventId: item.id,
        kind: 'system',
        nameVi: item.textVi,
        nameEn: item.textEn,
      };
    });
    setQueue((prev) => {
      const combined = [...prev, ...additions];
      return combined.length > EVENT_TOAST_MAX_QUEUED
        ? combined.slice(combined.length - EVENT_TOAST_MAX_QUEUED)
        : combined;
    });
    consumeSystemToasts();
  }, [systemToastQueue, consumeSystemToasts]);

  useEffect(() => {
    if (isBattleActive || visibleToast || queue.length === 0) return;
    const [next, ...rest] = queue;
    setVisibleToast(next);
    setExpanded(false);
    setQueue(rest);
  }, [isBattleActive, visibleToast, queue]);

  useEffect(() => {
    if (isBattleActive || !visibleToast || dismissSec <= 0) {
      setRemainingSec(0);
      return;
    }
    setRemainingSec(dismissSec);
    const interval = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    const timer = window.setTimeout(() => {
      setVisibleToast(null);
    }, dismissSec * 1000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [isBattleActive, visibleToast, dismissSec]);

  if (isBattleActive || !visibleToast) return null;

  const eventName =
    lang === 'vi'
      ? visibleToast.nameVi || visibleToast.nameEn
      : visibleToast.nameEn || visibleToast.nameVi;
  const message =
    visibleToast.kind === 'system'
      ? eventName
      : visibleToast.kind === 'start'
        ? t('eventUi.toastStart', { name: eventName })
        : t('eventUi.toastEnd', { name: eventName });

  return (
    <div
      role="status"
      data-testid="event-toast"
      data-expanded={expanded ? 'true' : 'false'}
      style={{
        backgroundColor: getBannerBackground(bannerOpacityPct, '15, 23, 42'),
      }}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 left-1/2 -translate-x-1/2 z-50 w-max max-w-[min(92vw,24rem)] rounded-lg border border-amber-500/60 px-3.5 py-2 text-xs text-amber-200 shadow-lg flex items-center gap-2.5 text-left"
    >
      <span
        onClick={() => setExpanded((prev) => !prev)}
        className={`min-w-0 flex-1 break-words leading-snug cursor-pointer md:cursor-default ${
          expanded ? '' : 'line-clamp-2 md:line-clamp-none'
        }`}
      >
        {message}
        {dismissSec > 0 && remainingSec > 0 && (
          <span
            data-testid="event-toast-countdown"
            className="ml-1.5 font-mono-nums text-[11px] text-amber-300/90 whitespace-nowrap"
          >
            ({t('eventUi.toastAutoClose', { sec: remainingSec })})
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={() => setVisibleToast(null)}
        aria-label="Close"
        className="text-slate-400 hover:text-slate-100 min-w-[32px] min-h-[32px] md:min-w-0 md:min-h-0 px-1 inline-flex items-center justify-center cursor-pointer shrink-0"
      >
        ×
      </button>
    </div>
  );
}
