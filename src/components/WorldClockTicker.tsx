import { useEffect } from 'react';
import { sanitizeWorldTimeConfig } from '../engine/worldClock';
import { useGameStore } from '../store/useGameStore';

export function WorldClockTicker() {
  const tickWorldClock = useGameStore((s) => s.tickWorldClock);
  const runWorldCatchUp = useGameStore((s) => s.runWorldCatchUp);
  const rawTickSeconds = useGameStore(
    (s) => s.adminConfig.worldTime?.tickSeconds
  );
  const tickSeconds = sanitizeWorldTimeConfig({
    tickSeconds: rawTickSeconds,
  }).tickSeconds;

  useEffect(() => {
    if (!useGameStore.getState().worldCatchUp?.active) {
      void runWorldCatchUp({ mode: 'banner' }).catch((err) => {
        console.error('[WorldClockTicker] Catch-up error on mount:', err);
      });
    }

    const intervalMs = Math.max(1, tickSeconds) * 1000;
    const timer = window.setInterval(() => {
      if (useGameStore.getState().worldCatchUp?.active) return;
      tickWorldClock();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (useGameStore.getState().worldCatchUp?.active) return;
        void runWorldCatchUp({ mode: 'banner' }).catch((err) => {
          console.error('[WorldClockTicker] Catch-up error on tab return:', err);
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [tickWorldClock, runWorldCatchUp, tickSeconds]);

  return null;
}
