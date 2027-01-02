import type { AreaFx, BaseFx, FinishedRun, GuardKind, MapFxScene, Pt, ShipKind, TripFx } from './mapFxScene';

/** Canvas painter of the star map effects. Coordinates are map units. */

/** Small squads show one ship, large ones three: the real number is written next to the base. */
export const shipsFor = (count: number) => (count > 50 ? 3 : count > 5 ? 2 : 1);

const TAU = Math.PI * 2;
export const SHIP_COLOR: Record<ShipKind, string> = {
  local: '#38BDF8',
  orbit: '#FDBA74',
  national: '#E2E8F0',
  commander: '#FBBF24',
  patrol: '#6EE7B7',
  enemy: '#F87171',
  pirate: '#E879F9',
  cargo: '#34D399',
};
const GUARD_RING: Record<string, { r: number; speed: number; start: number }> = {
  local: { r: 27, speed: 0.28, start: 0.4 },
  orbit: { r: 33, speed: -0.2, start: 2.2 },
  national: { r: 40, speed: 0.15, start: 3.9 },
  commander: { r: 47, speed: -0.13, start: 5.4 },
  patrol: { r: 53, speed: 0.55, start: 1.2 },
};
/** How far outside the view something may still be partly seen. */
const MARGIN = 70;

// Nose to the right, centred on 0,0
export const SHIP_HULL: Record<ShipKind, string> = {
  local: 'M5 0 L-3.5 -3.5 L-1.5 0 L-3.5 3.5 Z',
  patrol: 'M6 0 L-4 -2.6 L-2 0 L-4 2.6 Z',
  orbit: 'M-2.2 -2.2 H2.2 V2.2 H-2.2 Z M-7.5 -1.6 H-3.2 V1.6 H-7.5 Z M3.2 -1.6 H7.5 V1.6 H3.2 Z',
  national: 'M8 0 L2 -2.2 L-2 -6 L-4.5 -6 L-3 -1.8 L-6 0 L-3 1.8 L-4.5 6 L-2 6 L2 2.2 Z',
  commander: 'M9.5 0 L1 -3 L-5 -7.5 L-3.6 -2 L-7 0 L-3.6 2 L-5 7.5 L1 3 Z',
  enemy: 'M5 -3 L1 -1 L-5 -4 L-3 0 L-5 4 L1 1 L5 3 L3 0 Z',
  pirate: 'M6 -2 L1 -4 L-5 -3 L-3 0 L-5 3 L1 4 L6 2 L3.5 0 Z',
  cargo: 'M9 0 L5 -3 H-7 V3 H5 Z',
};
const hullPaths = new Map<ShipKind, Path2D>();
function hull(kind: ShipKind): Path2D {
  let path = hullPaths.get(kind);
  if (!path) hullPaths.set(kind, (path = new Path2D(SHIP_HULL[kind])));
  return path;
}

export interface MapFxTexts {
  battle: (ours: number, theirs: number, round: number, rounds: number) => string;
  result: (run: FinishedRun) => string;
  guard: Record<string, string>;
}
export interface MapFxFrame {
  /** Seconds, for everything that repeats. */
  t: number;
  /** World day right now, between two clock ticks. */
  day: number;
  /** Visible part of the map, in map units. */
  view: { x0: number; y0: number; x1: number; y1: number };
  selectedId: string;
  /** False when zoomed out so far that the words could not be read. */
  words: boolean;
  results: readonly (FinishedRun & { age: number })[];
  texts: MapFxTexts;
}

export const RESULT_SEC = 3;

export function drawMapFx(c: CanvasRenderingContext2D, scene: MapFxScene, f: MapFxFrame): void {
  const { t, view, texts } = f;
  const seen = (p: Pt) =>
    p.x > view.x0 - MARGIN && p.x < view.x1 + MARGIN && p.y > view.y0 - MARGIN && p.y < view.y1 + MARGIN;

  const ship = (x: number, y: number, angle: number, kind: ShipKind, size = 1) => {
    const cos = Math.cos(angle) * size;
    const sin = Math.sin(angle) * size;
    c.save();
    c.transform(cos, sin, -sin, cos, x, y);
    if (kind !== 'orbit') {
      c.fillStyle = '#FB923C';
      c.fillRect(kind === 'commander' || kind === 'cargo' ? -11 : -8, -0.9, 3.5, 1.8);
    }
    c.fillStyle = SHIP_COLOR[kind];
    c.fill(hull(kind));
    if (kind === 'national') {
      c.fillStyle = '#2563EB';
      c.fillRect(-3, -1, 6, 2);
    } else if (kind === 'commander') {
      c.fillStyle = '#B91C1C';
      c.fillRect(-3, -1.2, 7, 2.4);
    }
    c.restore();
  };
  const ring = (x: number, y: number, r: number, color: string, width: number, alpha: number) => {
    if (alpha <= 0) return;
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.globalAlpha = 1;
  };
  /** A shot with a short tail, `p` is how far it has come (0-1). */
  const bolt = (a: Pt, b: Pt, p: number, color: string) => {
    const tail = Math.max(0, p - 0.25);
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail);
    c.lineTo(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p);
    c.stroke();
  };
  const label = (text: string, x: number, y: number, color: string) => {
    if (!f.words) return;
    c.font = '700 9px system-ui, sans-serif';
    c.textAlign = 'center';
    const w = c.measureText(text).width + 10;
    c.fillStyle = 'rgba(8, 12, 20, 0.88)';
    c.fillRect(x - w / 2, y - 7, w, 13);
    c.strokeStyle = color;
    c.lineWidth = 0.8;
    c.strokeRect(x - w / 2, y - 7, w, 13);
    c.fillStyle = '#F8FAFC';
    c.fillText(text, x, y + 2.8);
  };

  const area = ({ fx, nodes }: AreaFx) => {
    const spots = nodes.filter(seen);
    const R = 58;
    spots.forEach((n, ni) => {
      const count = Math.max(3, Math.round(12 / spots.length));
      for (let i = 0; i < count; i++) {
        const seed = i * 2.39 + ni * 1.7;
        const p = (t * (0.24 + (i % 3) * 0.06) + i * 0.173 + ni * 0.31) % 1;
        if (fx === 'mua_thien_thach_vt') {
          const x = n.x + Math.cos(seed) * R * 0.9 + 22 - p * 44;
          const y = n.y - R + p * R * 2;
          const r = 1.3 + (i % 3) * 0.9;
          c.globalAlpha = Math.sin(p * Math.PI) * 0.9;
          c.strokeStyle = '#FDBA74';
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 5 * r, y - 11 * r);
          c.stroke();
          c.fillStyle = '#A8A29E';
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        } else if (fx === 'bao_ion') {
          // Each flash lasts a tenth of its cycle, in a new place every time
          if (p > 0.1) continue;
          const turn = Math.floor(t * (0.24 + (i % 3) * 0.06) + i * 0.173 + ni * 0.31);
          const a = seed + turn * 1.9;
          let x = n.x + Math.cos(a) * 24;
          let y = n.y + Math.sin(a) * 24;
          c.globalAlpha = 1 - p * 8;
          c.strokeStyle = '#A5F3FC';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(x, y);
          for (let s = 1; s <= 3; s++) {
            x += Math.cos(a + (s % 2 ? 0.8 : -0.8)) * 12;
            y += Math.sin(a + (s % 2 ? 0.8 : -0.8)) * 12;
            c.lineTo(x, y);
          }
          c.stroke();
        } else if (fx === 'gio_mat_troi') {
          const x = n.x - R + p * R * 2;
          const y = n.y + Math.sin(seed) * R * 0.8;
          c.globalAlpha = Math.sin(p * Math.PI) * 0.7;
          c.strokeStyle = '#FDE68A';
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 16, y);
          c.stroke();
        } else if (fx === 'tinh_van') {
          const r = R * (0.45 + 0.4 * Math.abs(Math.sin(seed)));
          const a = seed + t * 0.08;
          c.globalAlpha = 0.1;
          c.fillStyle = i % 2 ? '#A78BFA' : '#F472B6';
          c.beginPath();
          c.arc(n.x + Math.cos(a) * r, n.y + Math.sin(a) * r * 0.8, 15, 0, TAU);
          c.fill();
        } else if (i < 3) {
          // Gravity pulls rings in, the silent zone lets them drift out
          const q = (t * 0.22 + i / 3) % 1;
          const inward = fx === 'trong_luc';
          ring(n.x, n.y, 24 + (inward ? 1 - q : q) * 34, inward ? '#C084FC' : '#94A3B8', 1.2, Math.sin(q * Math.PI) * 0.55);
        }
        c.globalAlpha = 1;
      }
    });
  };

  const trip = (m: TripFx, index: number) => {
    const p =
      m.loopSec !== undefined
        ? (t / m.loopSec + index * 0.37) % 1
        : (m.progress ?? 0) + (f.day - scene.worldDay) * (m.perDay ?? 0);
    // Stay clear of both bases
    const q = 0.12 + Math.max(0, Math.min(1, p)) * 0.76;
    // The lane of the way this ship is on, and how far along it
    const points = [m.from, ...(m.stops ?? []), m.to];
    const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
    let rest = q * lengths.reduce((n, l) => n + l, 0);
    let leg = 0;
    while (leg < lengths.length - 1 && rest > lengths[leg]) rest -= lengths[leg++];
    const [from, to] = [points[leg], points[leg + 1]];
    const share = rest / Math.max(1, lengths[leg]);
    const x = from.x + (to.x - from.x) * share;
    const y = from.y + (to.y - from.y) * share;
    if (!seen({ x, y })) return;
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const place = (back: number, side: number, kind: ShipKind, size = 1) => {
      const s = side + Math.sin(t * 2 + back + side) * 0.8;
      ship(x + cos * back - sin * s, y + sin * back + cos * s, a, kind, size);
    };
    const big = m.ship === 'national' || m.ship === 'commander' ? 1.35 : 1;
    place(0, 0, m.ship);
    if (m.ships > 1) place(-11 * big, 8 * big, m.ship, 0.85);
    if (m.ships > 2) place(-11 * big, -8 * big, m.ship, 0.85);
    if (m.escorted) {
      place(4, -11, m.ship === 'enemy' ? 'enemy' : 'local', 0.8);
      place(-4, 11, m.ship === 'enemy' ? 'enemy' : 'local', 0.8);
    }
    if (m.ambushed) {
      const b = (t * 0.9) % 1;
      ring(x + Math.sin(t * 3) * 8, y + Math.cos(t * 2) * 6, 2 + b * 10, '#FDE68A', 1.6, 1 - b);
    }
    if (m.label) label(m.label, x, y - 17, SHIP_COLOR[m.ship]);
  };

  /** Names and numbers of the troops at the chosen base, on the side with more room. */
  const guardList = (x: number, y: number, groups: readonly { kind: GuardKind; count: number }[]) => {
    const rows = groups.map((g) => ({ ...g, text: `${texts.guard[g.kind]} ${g.count}` }));
    c.font = '700 9px system-ui, sans-serif';
    c.textAlign = 'left';
    const w = Math.max(...rows.map((r) => c.measureText(r.text).width)) + 30;
    const h = rows.length * 15 + 6;
    const left = x - view.x0 < view.x1 - x ? x + 62 : x - 62 - w;
    const top = y - 22 - h / 2; // clear of the base name below
    c.fillStyle = 'rgba(8, 12, 20, 0.92)';
    c.fillRect(left, top, w, h);
    c.strokeStyle = '#475569';
    c.lineWidth = 0.8;
    c.strokeRect(left, top, w, h);
    rows.forEach((r, i) => {
      const rowY = top + 10.5 + i * 15;
      ship(left + 12, rowY, -Math.PI / 2, r.kind, 0.8);
      c.fillStyle = '#F8FAFC';
      c.fillText(r.text, left + 23, rowY + 3);
    });
  };

  const base = ({ x, y, id, scene: s }: BaseFx) => {
    const seed = x * 0.13 + y * 0.07;
    if (s.kind === 'battle') {
      const ours = shipsFor(s.ours) + 1;
      const theirs = shipsFor(s.theirs) + 1;
      const spot = (a: number): Pt => ({ x: x + Math.cos(a) * 38, y: y + Math.sin(a) * 32 });
      const lead = t * 0.55 + seed;
      const us = Array.from({ length: ours }, (_, i) => lead + i * 0.45);
      const them = Array.from(
        { length: theirs },
        (_, i) => lead + Math.PI + i * 0.45 + 0.25 * Math.sin(t * 1.3 + i)
      );
      us.forEach((a) => ship(spot(a).x, spot(a).y, a + Math.PI / 2, 'local', 1.15));
      them.forEach((a) => ship(spot(a).x, spot(a).y, a + Math.PI / 2, s.foe, 1.15));
      for (let i = 0; i < 3; i++) {
        const p = (t * 1.1 + i * 0.37 + seed) % 1;
        const a = spot(us[i % ours]);
        const b = spot(them[i % theirs]);
        const [src, dst] = i === 1 ? [b, a] : [a, b];
        if (p < 0.55) bolt(src, dst, p / 0.55, i === 1 ? '#FECACA' : '#BAE6FD');
        else if (p < 0.8) ring(dst.x, dst.y, 2 + (p - 0.55) * 34, '#FDE68A', 1.7, 1 - (p - 0.55) / 0.25);
      }
      const share = s.ours / Math.max(1, s.ours + s.theirs);
      c.fillStyle = SHIP_COLOR[s.foe];
      c.fillRect(x - 32, y - 49, 64, 4);
      c.fillStyle = SHIP_COLOR.local;
      c.fillRect(x - 32, y - 49, 64 * share, 4);
      label(texts.battle(s.ours, s.theirs, s.round, s.rounds), x, y - 58, '#475569');
    } else if (s.kind === 'siege') {
      let hit = 0;
      const n = Math.min(7, 3 + shipsFor(s.count));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.12 + seed;
        const from = { x: x + Math.cos(a) * 46, y: y + Math.sin(a) * 42 };
        ship(from.x, from.y, a + Math.PI, 'enemy', 1.1);
        const p = (t * 0.7 + i * 0.31) % 1;
        if (p < 0.3) bolt(from, { x, y }, (p / 0.3) * 0.42, '#FECACA');
        else if (p < 0.5) hit = Math.max(hit, 1 - (p - 0.3) / 0.2);
      }
      ring(x, y, 27, '#7DD3FC', 2, 0.25 + hit * 0.7);
    } else if (s.kind === 'threat') {
      // Waiting at a distance, guns silent
      const n = shipsFor(s.count) + 1;
      for (let i = 0; i < n; i++) {
        const a = -0.9 + i * 0.5 + 0.12 * Math.sin(t * 0.5 + i) + seed;
        ship(x + Math.cos(a) * 58, y + Math.sin(a) * 52, a + Math.PI, 'enemy', 1.1);
      }
      ring(x, y, 27, '#F87171', 1.6, 0.25 + 0.25 * Math.sin(t * 2.4));
    } else if (s.kind === 'pirates') {
      const n = shipsFor(s.count) + 1;
      for (let i = 0; i < n; i++) {
        const a = 0.9 * Math.sin(t * 0.45 + i + seed) + i * 2.1 + seed;
        const r = 45 + 5 * Math.sin(t * 0.9 + i * 2);
        const from = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.85 };
        ship(from.x, from.y, a + (Math.cos(t * 0.45 + i + seed) > 0 ? 1 : -1) * 1.57, 'pirate', 1.15);
        const p = (t * 0.5 + i * 0.4) % 1;
        if (p < 0.25) bolt(from, { x, y }, (p / 0.25) * 0.55, '#F5D0FE');
      }
    } else {
      for (const g of s.groups) {
        const o = GUARD_RING[g.kind];
        const n = shipsFor(g.count);
        const size = g.kind === 'local' ? 0.9 : 1;
        for (let i = 0; i < n; i++) {
          const a = o.start + seed + t * o.speed + (i * (g.kind === 'local' ? 14 : 21)) / o.r;
          const px = x + Math.cos(a) * o.r;
          const py = y + Math.sin(a) * o.r;
          ship(px, py, a + (o.speed > 0 ? 1.57 : -1.57), g.kind, size);
        }
      }
      if (id === f.selectedId) guardList(x, y, s.groups);
    }
  };

  c.lineJoin = 'round';
  scene.areas.forEach(area);
  scene.trips.forEach(trip);
  // The chosen base last: its list may cover a neighbour
  const chosen = scene.bases.find((b) => b.id === f.selectedId);
  for (const b of scene.bases) if (b !== chosen && seen(b)) base(b);
  if (chosen && seen(chosen)) base(chosen);
  for (const m of scene.motherships) {
    if (seen(m)) ship(m.x + Math.sin(t * 0.3) * 4, m.y - 46 + Math.sin(t * 0.7) * 2, 0, 'enemy', 4);
  }
  for (const r of f.results) {
    const p = r.age / RESULT_SEC;
    if (p < 0 || p >= 1 || !seen(r)) continue;
    const color = r.won ? '#4ADE80' : '#F87171';
    ring(r.x, r.y, 24 + p * 20, color, 2.2, 1 - p * p);
    c.globalAlpha = 1 - p * p;
    label(texts.result(r), r.x, r.y - 40 - p * 12, color);
    c.globalAlpha = 1;
  }
}
