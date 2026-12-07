import { useEffect } from 'react';
import { sanitizeWorldTimeConfig } from '../engine/worldClock';
import { useGameStore } from '../store/useGameStore';

export function WorldClockTicker() {
  const tickWorldClock = useGameStore((s) => s.tickWorldClock);
  const rawTickSeconds = useGameStore(
    (s) => s.adminConfig.worldTime?.tickSeconds
  );
  const tickSeconds = sanitizeWorldTimeConfig({
    tickSeconds: rawTickSeconds,
  }).tickSeconds;

  useEffect(() => {
    tickWorldClock();

    const intervalMs = Math.max(1, tickSeconds) * 1000;
    const timer = window.setInterval(() => {
      tickWorldClock();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tickWorldClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [tickWorldClock, tickSeconds]);

  return null;
}
