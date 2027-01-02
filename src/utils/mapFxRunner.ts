import { drawMapFx, RESULT_SEC } from './mapFxDraw';
import type { FinishedRun, MapFxScene } from './mapFxScene';

/** Draws the star map effects frame by frame. Runs in a worker, or on the page in old browsers. */

/** Everything the painter needs. Times are epoch milliseconds, so page and worker agree. */
export interface MapFxState {
  scene: MapFxScene;
  sceneAt: number;
  results: (FinishedRun & { at: number })[];
  bounds: { width: number; height: number };
  zoom: number;
  pan: { x: number; y: number };
  selectedId: string;
  /** Sentences with {names} still to fill in. */
  texts: { battle: string; won: string; lost: string; guard: Record<string, string> };
  size: { width: number; height: number; density: number };
  calm: boolean;
  /** Nothing is drawn while the map cannot be seen. */
  active: boolean;
}

/** Below this many screen pixels per map unit, guards are too small to tell apart. */
const MIN_GUARD_SCALE = 0.7;
const MIN_TEXT_SCALE = 0.65;
/** A frame that takes longer than this on average drops the guards, then half the frames. */
const SLOW_FRAME_MS = 5;

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));

export function startMapFx(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const c = canvas.getContext('2d') as CanvasRenderingContext2D | null;
  let state: MapFxState | null = null;
  let frame = 0;
  let last = 0;
  let cost = 0;
  let level: 0 | 1 | 2 = 0;
  const startedAt = Date.now();

  const loop = () => {
    frame = requestAnimationFrame(loop);
    if (!c || !state?.active) return;
    const s = state;
    const { width, height, density } = s.size;
    const began = performance.now();
    // 3 ms of slack: screens do not refresh at exact multiples
    if (width === 0 || began - last < 1000 / (level === 2 || s.calm ? 15 : 30) - 3) return;
    last = began;
    const now = Date.now();

    const w = Math.round(width * density);
    const h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // Same fit as the SVG below: whole map centred in the box, then pan and zoom
    const unit = Math.min(width / s.bounds.width, height / s.bounds.height) * s.zoom;
    const left = width / 2 + s.pan.x - (s.bounds.width / 2) * unit;
    const top = height / 2 + s.pan.y - (s.bounds.height / 2) * unit;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(unit * density, 0, 0, unit * density, left * density, top * density);

    const noGuards = level > 0 || unit < MIN_GUARD_SCALE;
    const lasting = s.results.filter((r) => now < r.at).map((r) => r.battle);
    const bases = s.scene.bases.filter(
      (x) => !(noGuards && x.scene.kind === 'guard') && !lasting.some((l) => l.id === x.id)
    );
    drawMapFx(
      c,
      { ...s.scene, bases: [...bases, ...lasting] },
      {
        t: (now - startedAt) / 1000,
        day: s.scene.worldDay + ((now - s.sceneAt) / 1000) * s.scene.daysPerSec,
        view: {
          x0: -left / unit,
          y0: -top / unit,
          x1: (width - left) / unit,
          y1: (height - top) / unit,
        },
        selectedId: s.selectedId,
        words: unit >= MIN_TEXT_SCALE,
        results: s.results
          .map((r) => ({ ...r, age: (now - r.at) / 1000 }))
          .filter((r) => r.age < RESULT_SEC),
        texts: {
          battle: (our, enemy, round, rounds) =>
            fill(s.texts.battle, { our, enemy, round, rounds }),
          result: (r) =>
            r.won
              ? fill(s.texts.won, { cr: r.credits.toLocaleString('vi-VN') })
              : s.texts.lost,
          guard: s.texts.guard,
        },
      }
    );
    cost = cost * 0.95 + (performance.now() - began) * 0.05;
    if (cost > SLOW_FRAME_MS && level < 2) {
      level += 1;
      cost = 0;
    }
  };
  frame = requestAnimationFrame(loop);

  return {
    update: (next: MapFxState) => {
      state = next;
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
