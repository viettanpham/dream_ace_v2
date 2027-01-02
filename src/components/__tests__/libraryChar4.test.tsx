// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryView } from '../library/LibraryView';
import {
  VIEWER_PREFS_STORAGE_KEY,
  createShuffleBag,
  drawFromShuffleBag,
  pickViewerCharacters,
  type FullscreenPilotInfo,
  type ViewerCharacterGroup,
} from '../library/FullscreenViewer';
import {
  CHANNEL_URLS,
  clearPilotLibraryMemoryCache,
} from '../../engine/pilotLibrary';
import { useGameStore } from '../../store/useGameStore';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeJsonResponse(data: unknown, ok = true, status = ok ? 200 : 500) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installMockFetch() {
  const base = 'https://cdn.example/releases/r-c4';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-c4',
      releaseCommitSha: 'sha-c4',
      releaseBaseUrl: base,
      releaseManifestUrl: 'manifest.json',
      rawReleaseBaseUrl: base,
      history: [],
    },
    [`${base}/manifest.json`]: {
      entries: {
        profiles: 'profiles/index.json',
        galleries: 'galleries/index.json',
        stories: 'stories/index.json',
      },
    },
    [`${base}/profiles/index.json`]: {
      entries: [
        {
          pilotId: 'lyra',
          personaCode: 'C06',
          displayName: 'Lyra',
          fullName: 'Lyra Voss',
          profilePath: 'profiles/lyra.json',
          storyAvailable: false,
          galleryPath: 'galleries/lyra.json',
          availableGalleryImageCount: 2,
        },
        {
          pilotId: 'alviss',
          personaCode: 'C01',
          displayName: 'Alviss',
          fullName: 'Alviss Vance',
          profilePath: 'profiles/alviss.json',
          storyAvailable: false,
          galleryPath: 'galleries/alviss.json',
          availableGalleryImageCount: 3,
        },
      ],
    },
    [`${base}/galleries/index.json`]: { entries: [] },
    [`${base}/stories/index.json`]: { entries: [] },
    [`${base}/profiles/lyra.json`]: {
      displayName: 'Lyra',
      fullName: 'Lyra Voss',
      gender: 'Nữ',
      role: 'Đặc biệt',
      personality: 'Linh hoạt',
      shortDescription: 'Lyra desc',
      characterQuote: 'Lyra quote',
      specialties: [],
      origin: 'Nebula',
      biography: { text: '' },
      story: { available: false },
    },
    [`${base}/profiles/alviss.json`]: {
      displayName: 'Alviss',
      fullName: 'Alviss Vance',
      gender: 'Nam',
      role: 'Tấn công',
      personality: 'Quyết đoán',
      shortDescription: 'Alviss desc',
      characterQuote: 'Alviss quote',
      specialties: [],
      origin: 'North',
      biography: { text: '' },
      story: { available: false },
    },
    [`${base}/galleries/lyra.json`]: {
      images: [
        {
          assetId: 'lyra-1',
          order: 1,
          category: 'portrait',
          width: 1000,
          height: 1500,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/lyra-1-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/lyra-1-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/lyra-1-card.webp', width: 400, height: 520 },
          },
        },
        {
          assetId: 'lyra-2',
          order: 2,
          category: 'combat',
          width: 1600,
          height: 900,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/lyra-2-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/lyra-2-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/lyra-2-card.webp', width: 400, height: 520 },
          },
        },
      ],
    },
    [`${base}/galleries/alviss.json`]: {
      images: [
        {
          assetId: 'alv-1',
          order: 1,
          category: 'portrait',
          width: 1200,
          height: 1600,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alv-1-full.webp',
        },
        {
          assetId: 'alv-2',
          order: 2,
          category: 'combat',
          width: 1200,
          height: 900,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alv-2-full.webp',
        },
        {
          assetId: 'alv-3',
          order: 3,
          category: 'cockpit',
          width: 1400,
          height: 900,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alv-3-full.webp',
        },
      ],
    },
  };

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url in routes) return makeJsonResponse(routes[url]);
    return makeJsonResponse({}, false, 404);
  });
}

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 15));
  });
}

async function openLibraryViewer(root: Root, container: HTMLDivElement) {
  await act(async () => {
    root.render(createElement(LibraryView));
  });
  await flushAsync();
  await act(async () => {
    container
      .querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
      .click();
  });
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  clearPilotLibraryMemoryCache();
  localStorage.clear();
  useGameStore.setState({
    screen: 'HANGAR',
    activeTab: 'library',
    language: 'vi',
    battle: null,
    libraryWideView: false,
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  container?.remove();
  container = null;
  vi.restoreAllMocks();
});

describe('CHAR-4 — Extended FullscreenViewer (zoom/pan, slideshow, panels)', () => {
  it('1) shuffle bag covers all images before repeating and never repeats back-to-back', () => {
    const total = 5;
    let current = 0;
    let bag = createShuffleBag(total, current);
    const drawn: number[] = [current];

    for (let step = 0; step < 30; step++) {
      const res = drawFromShuffleBag(bag, total, current);
      expect(res.nextIndex).not.toBe(current);
      expect(res.nextIndex).toBeGreaterThanOrEqual(0);
      expect(res.nextIndex).toBeLessThan(total);
      current = res.nextIndex;
      bag = res.nextBag;
      drawn.push(current);
    }

    // First cycle (indices 0..4) covers all 5 unique images
    expect(new Set(drawn.slice(0, 5)).size).toBe(5);
    // Subsequent 5-item windows also cover all 5 unique images
    expect(new Set(drawn.slice(5, 10)).size).toBe(5);
    expect(new Set(drawn.slice(10, 15)).size).toBe(5);
  });

  it('2) interval button cycles 3s -> 6s -> 10s -> 15s -> 3s and saves to viewerPrefs', async () => {
    installMockFetch();
    await openLibraryViewer(root!, container!);

    const intervalBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-interval-btn"]',
    )!;
    expect(intervalBtn.textContent).toContain('3s');

    const expected = ['6s', '10s', '15s', '3s'];
    for (const label of expected) {
      await act(async () => {
        intervalBtn.click();
      });
      expect(intervalBtn.textContent).toContain(label);
    }

    // Click once more to leave saved at 6s and verify persistence
    await act(async () => {
      intervalBtn.click();
    });
    const prefs = JSON.parse(
      localStorage.getItem(VIEWER_PREFS_STORAGE_KEY) || '{}',
    ) as { intervalSec?: number };
    expect(prefs.intervalSec).toBe(6);
  });

  it('3) Esc closes the open panel first, then closes the viewer', async () => {
    installMockFetch();
    await openLibraryViewer(root!, container!);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="fullscreen-info-btn"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-info-panel"]'),
    ).not.toBeNull();

    // First Esc closes info panel, viewer remains open
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-info-panel"]'),
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="library-fullscreen-viewer"]'),
    ).not.toBeNull();

    // Second Esc closes viewer
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container!.querySelector('[data-testid="library-fullscreen-viewer"]'),
    ).toBeNull();
  });

  it('4) pilot selection updates playlist count and footer summary', async () => {
    installMockFetch();
    await openLibraryViewer(root!, container!);

    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 02');
    expect(
      container!.querySelector('[data-testid="fullscreen-pilot-meta"]')?.textContent,
    ).toContain('Đặc biệt');

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="fullscreen-pilots-btn"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-pilots-footer"]')?.textContent,
    ).toContain('Đang phát: 1 nhân vật · 2 ảnh');

    // Select all pilots (Lyra 2 + Alviss 3 = 5 images)
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="fullscreen-pilots-all-btn"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-pilots-footer"]')?.textContent,
    ).toContain('Đang phát: 2 nhân vật · 5 ảnh');
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 05');

    // Switch back to current pilot only
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="fullscreen-pilots-current-btn"]',
        )!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 02');
  });

  it('4b) quick pick chooses characters by folder and by gender', async () => {
    installMockFetch();
    await openLibraryViewer(root!, container!);
    const q = (id: string) =>
      container!.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
    const click = async (id: string) => {
      await act(async () => {
        q(id)!.click();
      });
    };
    const footer = () => q('fullscreen-pilots-footer')?.textContent;

    await click('fullscreen-pilots-btn');
    await click('fullscreen-pick-group-pilot');
    expect(footer()).toContain('2 nhân vật · 5 ảnh');
    await click('fullscreen-pick-sex-M');
    expect(footer()).toContain('1 nhân vật · 3 ảnh');
    await click('fullscreen-pick-sex-F');
    expect(footer()).toContain('1 nhân vật · 2 ảnh');
    expect(q('fullscreen-pick-group-pilot')?.getAttribute('aria-pressed')).toBe('true');

    // Ticking one character by hand drops the quick pick
    await click('fullscreen-pilot-checkbox-alviss');
    expect(footer()).toContain('2 nhân vật · 5 ảnh');
    expect(q('fullscreen-pick-sex-F')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('4c) pickViewerCharacters combines several folders with a gender', () => {
    const mk = (pilotId: string, group: ViewerCharacterGroup, sex: 'F' | 'M') =>
      ({ pilotId, group, sex }) as FullscreenPilotInfo;
    const roster = [
      mk('p', 'pilot', 'F'),
      mk('a1', 'admiral', 'F'),
      mk('a2', 'admiral', 'M'),
      mk('m', 'vss_manager', 'F'),
    ];
    const ids = (...args: [ViewerCharacterGroup[], 'F' | 'M' | null]) =>
      pickViewerCharacters(roster, ...args).map((c) => c.pilotId);
    expect(ids(['admiral', 'vss_manager'], 'F')).toEqual(['a1', 'm']);
    expect(ids([], 'M')).toEqual(['a2']);
    expect(ids([], null)).toHaveLength(4);
  });

  it('5) zoom buttons clamp between 100% and 400%', async () => {
    installMockFetch();
    await openLibraryViewer(root!, container!);

    const zoomOut = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-zoom-out"]',
    )!;
    const zoomIn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-zoom-in"]',
    )!;
    const zoomVal = container!.querySelector<HTMLSpanElement>(
      '[data-testid="fullscreen-zoom-value"]',
    )!;
    const fitBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-zoom-fit"]',
    )!;

    expect(zoomVal.textContent).toBe('100%');

    // Clicking - at 100% stays clamped at 100%
    await act(async () => {
      zoomOut.click();
    });
    expect(zoomVal.textContent).toBe('100%');

    // Click + many times -> clamps cleanly at 400%
    for (let i = 0; i < 16; i++) {
      await act(async () => {
        zoomIn.click();
      });
    }
    expect(zoomVal.textContent).toBe('400%');

    // Clicking Fit resets back to 100%
    await act(async () => {
      fitBtn.click();
    });
    expect(zoomVal.textContent).toBe('100%');
  });
});
