import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type { PilotAccount } from '../types/game';
import { RESULT_SEC } from '../utils/mapFxDraw';
import { startMapFx, type MapFxState } from '../utils/mapFxRunner';
import { buildMapFxScene, findFinishedRuns } from '../utils/mapFxScene';
import { getEnvPrefersReducedMotion, usePerfMode } from '../utils/perfPrefs';

interface MapFxLayerProps {
  bounds: { width: number; height: number };
  zoom: number;
  pan: { x: number; y: number };
  selectedId: string;
}

/** At normal world speed a battle is over in seconds: keep showing it at least this long. */
const MIN_BATTLE_MS = 8000;

/** Worker where the browser can, so a heavy world tick does not freeze the picture. */
function openPainter(canvas: HTMLCanvasElement): {
  update: (state: MapFxState) => void;
  stop: () => void;
} {
  if (typeof Worker !== 'undefined' && 'transferControlToOffscreen' in canvas) {
    const worker = new Worker(new URL('../utils/mapFx.worker.ts', import.meta.url), {
      type: 'module',
    });
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage(offscreen, [offscreen]);
    return { update: (state) => worker.postMessage(state), stop: () => worker.terminate() };
  }
  return startMapFx(canvas);
}

/**
 * One canvas over the star map. It reads the state that is already in memory: no requests
 * and nothing is saved.
 */
export function MapFxLayer({ bounds, zoom, pan, selectedId }: MapFxLayerProps) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [perfMode] = usePerfMode();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const painter = useRef<ReturnType<typeof openPainter> | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0, density: 1 });
  const [active, setActive] = useState(true);
  // Few CPU cores alone are no reason to cut back: the painter measures its own cost
  const calm = perfMode === 'low' || getEnvPrefersReducedMotion();

  const scene = useMemo(
    () => ({
      scene: buildMapFxScene(pilot, adminConfig, { guards: !calm }),
      sceneAt: Date.now(),
    }),
    [pilot, adminConfig, calm]
  );

  const prevPilot = useRef<PilotAccount>(pilot);
  const results = useRef<MapFxState['results']>([]);
  const firstSeen = useRef(new Map<string, number>());

  const texts = useMemo(
    () => ({
      battle: t('map.fx.battle'),
      won: t('map.fx.won'),
      lost: t('map.fx.lost'),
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

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // A canvas can be handed to a worker only once, so each start gets a new one
    const canvas = document.createElement('canvas');
    canvas.dataset.testid = 'map-fx-canvas';
    canvas.className = 'w-full h-full';
    box.append(canvas);
    const mine = openPainter(canvas);
    painter.current = mine;

    const resize = new ResizeObserver(() =>
      setSize({
        width: box.clientWidth,
        height: box.clientHeight,
        density: Math.min(window.devicePixelRatio || 1, 2),
      })
    );
    resize.observe(box);
    let onScreen = true;
    const check = () => setActive(onScreen && !document.documentElement.dataset.paused);
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      check();
    });
    sight.observe(box);
    const paused = new MutationObserver(check);
    paused.observe(document.documentElement, { attributeFilter: ['data-paused'] });
    return () => {
      mine.stop();
      painter.current = null;
      canvas.remove();
      resize.disconnect();
      sight.disconnect();
      paused.disconnect();
    };
  }, []);

  useEffect(() => {
    if (prevPilot.current !== pilot) {
      const now = Date.now();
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
    }
    painter.current?.update({
      ...scene,
      results: results.current,
      bounds,
      zoom,
      pan,
      selectedId,
      texts,
      size,
      calm,
      active,
    });
  }, [pilot, scene, bounds, zoom, pan, selectedId, texts, size, calm, active]);

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none"
    />
  );
}
