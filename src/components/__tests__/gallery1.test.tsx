// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHANNEL_URLS,
  clearPilotLibraryMemoryCache,
} from '../../engine/pilotLibrary';
import { useGameStore } from '../../store/useGameStore';
import { readViewerPrefs } from '../library/FullscreenViewer';
import { LibraryView } from '../library/LibraryView';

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
  const base = 'https://cdn.example/releases/r-g1';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-g1',
      releaseCommitSha: 'sha-g1',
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
    [`${base}/galleries/lyra.json`]: {
      images: [
        {
          assetId: 'lyra-1',
          order: 1,
          category: 'portrait',
          width: 800,
          height: 1000,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/lyra-1-full.webp',
          thumbnails: {
            card: { cdnPath: 'images/lyra-1-card.webp', width: 400, height: 500 },
          },
        },
        {
          assetId: 'lyra-2',
          order: 2,
          category: 'combat',
          width: 800,
          height: 1000,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/lyra-2-full.webp',
          thumbnails: {
            card: { cdnPath: 'images/lyra-2-card.webp', width: 400, height: 500 },
          },
        },
        {
          assetId: 'lyra-3',
          order: 3,
          category: 'cockpit',
          width: 800,
          height: 1000,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/lyra-3-full.webp',
          thumbnails: {
            card: { cdnPath: 'images/lyra-3-card.webp', width: 400, height: 500 },
          },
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

async function flushPromises() {
  await act(async () => {
    for (let i = 0; i < 8; i++) {
      await Promise.resolve();
    }
  });
}

function dispatchPointer(
  el: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  coords: { x: number; y: number },
) {
  const evt = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: coords.x,
    clientY: coords.y,
    button: 0,
  });
  Object.defineProperty(evt, 'pointerId', { value: 1 });
  Object.defineProperty(evt, 'isPrimary', { value: true });
  Object.defineProperty(evt, 'pointerType', { value: 'mouse' });
  el.dispatchEvent(evt);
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
  vi.useRealTimers();
  act(() => {
    root?.unmount();
  });
  root = null;
  container?.remove();
  container = null;
  vi.restoreAllMocks();
});

describe('TASK GALLERY-1 — Library auto-slide, Ảnh-only gallery, overlay menu viewer, zoom/pan/swipe', () => {
  it('1) detail view auto-slide is ON by default and advances after interval with fake timers; pause stops it', async () => {
    vi.useFakeTimers();
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushPromises();

    expect(readViewerPrefs().autoSlide).toBe(true);
    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-autoslide-toggle"]',
    )!;
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    const counter = () =>
      container!.querySelector('[data-testid="library-image-counter"]')
        ?.textContent;
    expect(counter()).toContain('1 / 3');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(counter()).toContain('2 / 3');

    await act(async () => {
      toggle.click();
    });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(readViewerPrefs().autoSlide).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(counter()).toContain('2 / 3');
  });

  it('2) detail view no longer renders the bottom strip while the Ảnh tab lists thumbs with aspect-[4/5]', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushPromises();

    const stageImg = container!.querySelector<HTMLImageElement>(
      '[data-testid="library-stage-image"]',
    )!;
    expect(stageImg.className).toContain('object-contain');
    // No bottom strip lazy thumbs under center stage
    const centerSection = stageImg.closest('section')!;
    expect(centerSection.querySelectorAll('img[loading="lazy"]').length).toBe(0);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-gallery"]')!
        .click();
    });

    const thumb = container!.querySelector<HTMLButtonElement>(
      '[data-testid="gallery-thumb-lyra-1"]',
    )!;
    expect(thumb.className).toContain('aspect-[4/5]');
    expect(thumb.className).not.toContain('aspect-[3/4]');
  });

  it('3) fullscreen opens with menu closed, menu toggle & M toggle it, no auto-hide after 5s, and no progress bar', async () => {
    vi.useFakeTimers();
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushPromises();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
        .click();
    });

    const rail = container!.querySelector('[data-testid="fullscreen-thumb-strip"]')!;
    const playerBar = container!.querySelector(
      '[data-testid="fullscreen-player-bar"]',
    )!;
    expect(rail.getAttribute('data-ui-hidden')).toBe('true');
    expect(playerBar.getAttribute('data-ui-hidden')).toBe('true');
    expect(
      container!.querySelector('[data-testid="fullscreen-progress-bar"]'),
    ).toBeNull();

    const menuBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-menu-toggle"]',
    )!;
    await act(async () => {
      menuBtn.click();
    });
    expect(rail.getAttribute('data-ui-hidden')).toBe('false');
    expect(playerBar.getAttribute('data-ui-hidden')).toBe('false');

    // Does NOT auto-hide after 5s
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(rail.getAttribute('data-ui-hidden')).toBe('false');
    expect(playerBar.getAttribute('data-ui-hidden')).toBe('false');

    // M toggles menu closed then open
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'm', bubbles: true }),
      );
    });
    expect(rail.getAttribute('data-ui-hidden')).toBe('true');
    expect(playerBar.getAttribute('data-ui-hidden')).toBe('true');
  });

  it('4) zoom then Đặt lại resets 100%/pan 0, wheel+drag pan inside clamp, and >=60px horizontal drag at 100% changes image', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushPromises();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
        .click();
    });

    const stage = container!.querySelector<HTMLDivElement>(
      '[data-testid="fullscreen-stage"]',
    )!;
    const zoomValue = () =>
      container!.querySelector('[data-testid="fullscreen-zoom-value"]')
        ?.textContent;
    const stageImg = () =>
      container!.querySelector<HTMLImageElement>(
        '[data-testid="fullscreen-stage-image"]',
      )!;

    // Wheel zoom in twice (100% -> 150%) while menu is closed
    await act(async () => {
      stage.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -100, bubbles: true }),
      );
      stage.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -100, bubbles: true }),
      );
    });
    expect(zoomValue()).toBe('150%');

    const resetChip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-reset-chip"]',
    )!;
    expect(resetChip.textContent).toContain('150% · Đặt lại');

    // Pointer drag pans within clamp
    await act(async () => {
      dispatchPointer(stage, 'pointerdown', { x: 200, y: 200 });
      dispatchPointer(stage, 'pointermove', { x: 245, y: 230 });
      dispatchPointer(stage, 'pointerup', { x: 245, y: 230 });
    });
    expect(stageImg().style.transform).toContain('translate(45px, 30px) scale(1.5)');

    // Click Đặt lại chip -> 100% + pan 0
    await act(async () => {
      resetChip.click();
    });
    expect(zoomValue()).toBe('100%');
    expect(stageImg().style.transform).toMatch(
      /translate\(0px(?:,\s*0px)?\) scale\(1\)/,
    );
    expect(
      container!.querySelector('[data-testid="fullscreen-reset-chip"]'),
    ).toBeNull();

    // Vertical drag at 100% does nothing
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 03');
    await act(async () => {
      dispatchPointer(stage, 'pointerdown', { x: 200, y: 150 });
      dispatchPointer(stage, 'pointermove', { x: 205, y: 260 });
      dispatchPointer(stage, 'pointerup', { x: 205, y: 260 });
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 03');

    // Horizontal drag >= 60px at 100% changes image (left swipe -> next)
    await act(async () => {
      dispatchPointer(stage, 'pointerdown', { x: 300, y: 200 });
      dispatchPointer(stage, 'pointermove', { x: 220, y: 205 });
      dispatchPointer(stage, 'pointerup', { x: 220, y: 205 });
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('02 / 03');
  });
});
