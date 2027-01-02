import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type { PilotAccount } from '../types/game';
import { drawMapFx, RESULT_SEC } from '../utils/mapFxDraw';
import { buildMapFxScene, findFinishedRuns, type FinishedRun } from '../utils/mapFxScene';
import { getEnvPrefersReducedMotion, usePerfMode } from '../utils/perfPrefs';

interface MapFxLayerProps {
  hostRef: RefObject<HTMLDivElement | null>;
  bounds: { width: number; height: number };
  zoom: number;
  pan: { x: number; y: number };
  selectedId: string;
}

/** Below this many screen pixels per map unit, guards are too small to tell apart. */
const MIN_GUARD_SCALE = 0.7;
const MIN_TEXT_SCALE = 0.65;
/** A frame that takes longer than this on average drops the guards, then half the frames. */
const SLOW_FRAME_MS = 5;
/** At normal world speed a battle is over in seconds: keep showing it at least this long. */
const MIN_BATTLE_MS = 8000;

/**
 * One canvas over the star map. It reads the state that is already in memory: no requests,
 * nothing is saved, and React does not render while it runs.
 */
export function MapFxLayer({ hostRef, bounds, zoom, pan, selectedId }: MapFxLayerProps) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [perfMode] = usePerfMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Few CPU cores alone are no reason to cut back: the loop measures its own cost
  const calm = perfMode === 'low' || getEnvPrefersReducedMotion();

  const scene = useMemo(
    () => ({
      data: buildMapFxScene(pilot, adminConfig, { guards: !calm }),
      at: performance.now(),
    }),
    [pilot, adminConfig, calm]
  );

  const prevPilot = useRef<PilotAccount>(pilot);
  const results = useRef<(FinishedRun & { at: number })[]>([]);
  const firstSeen = useRef(new Map<string, number>());
  useEffect(() => {
    const now = performance.now();
    const seen = firstSeen.current;
    const finished = findFinishedRuns(prevPilot.current, pilot).map((r) => {
      const began = Math.min(...r.runIds.map((id) => seen.get(id) ?? now));
      return { ...r, at: Math.max(now, began + MIN_BATTLE_MS) };
    });
    results.current = [
      ...results.current.filter((r) => now - r.at < RESULT_SEC * 1000),
      ...finished,
    ];
    firstSeen.current = new Map(
      (pilot.autoRuns ?? []).map((r) => [r.id, seen.get(r.id) ?? now])
    );
    prevPilot.current = pilot;
  }, [pilot]);

  const texts = useMemo(
    () => ({
      battle: (our: number, enemy: number, round: number, rounds: number) =>
        t('map.fx.battle', { our, enemy, round, rounds }),
      result: (r: FinishedRun) =>
        r.won ? t('map.fx.won', { cr: r.credits.toLocaleString('vi-VN') }) : t('map.fx.lost'),
      guard: {
        local: t('map.fx.guard.local'),
        orbit: t('map.fx.guard.orbit'),
        national: t('map.fx.guard.national'),
        commander: t('map.fx.guard.commander'),
        patrol: t('map.fx.guard.patrol'),
      },
    }),
    [t]
  );

  // The loop below lives as long as the map: it reads the newest values from here
  const live = useRef({ scene, bounds, zoom, pan, selectedId, texts });
  live.current = { scene, bounds, zoom, pan, selectedId, texts };

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !host || !c) return;
    let frame = 0;
    let last = 0;
    let onScreen = true;
    let width = host.clientWidth;
    let height = host.clientHeight;
    let cost = 0;
    let level: 0 | 1 | 2 = 0;

    const fit = () => {
      width = host.clientWidth;
      height = host.clientHeight;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(host);
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    });
    sight.observe(host);

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // 3 ms of slack: screens do not refresh at exact multiples
      if (now - last < 1000 / (level === 2 || calm ? 15 : 30) - 3) return;
      if (!onScreen || width === 0 || document.documentElement.dataset.paused) return;
      last = now;
      const began = performance.now();
      const { scene: s, bounds: b, zoom: z, pan: p, selectedId: id, texts: words } = live.current;

      // Same fit as the SVG below: whole map centred in the box, then pan and zoom
      const unit = Math.min(width / b.width, height / b.height) * z;
      const left = width / 2 + p.x - (b.width / 2) * unit;
      const top = height / 2 + p.y - (b.height / 2) * unit;
      const density = canvas.width / width;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(unit * density, 0, 0, unit * density, left * density, top * density);

      const noGuards = level > 0 || unit < MIN_GUARD_SCALE;
      const lasting = results.current.filter((r) => now < r.at).map((r) => r.battle);
      const bases = s.data.bases.filter(
        (x) =>
          !(noGuards && x.scene.kind === 'guard') && !lasting.some((l) => l.id === x.id)
      );
      drawMapFx(
        c,
        { ...s.data, bases: [...bases, ...lasting] },
        {
          t: now / 1000,
          day: s.data.worldDay + ((now - s.at) / 1000) * s.data.daysPerSec,
          view: {
            x0: -left / unit,
            y0: -top / unit,
            x1: (width - left) / unit,
            y1: (height - top) / unit,
          },
          selectedId: id,
          words: unit >= MIN_TEXT_SCALE,
          results: results.current.map((r) => ({ ...r, age: (now - r.at) / 1000 })),
          texts: words,
        }
      );
      cost = cost * 0.95 + (performance.now() - began) * 0.05;
      if (cost > SLOW_FRAME_MS && level < 2) {
        level += 1;
        cost = 0;
      }
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
    };
  }, [hostRef, calm]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="map-fx-canvas"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
