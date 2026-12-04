// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryView } from '../library/LibraryView';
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
  const base = 'https://cdn.example/releases/r-c5';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-c5',
      releaseCommitSha: 'sha-c5',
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
          pilotId: 'alviss',
          personaCode: 'C01',
          displayName: 'Alviss',
          fullName: 'Alviss Vance',
          profilePath: 'profiles/alviss.json',
          storyAvailable: false,
          galleryPath: 'galleries/alviss.json',
          availableGalleryImageCount: 1,
        },
        {
          pilotId: 'lyra',
          personaCode: 'C06',
          displayName: 'Lyra',
          fullName: 'Lyra Voss',
          profilePath: 'profiles/lyra.json',
          storyAvailable: true,
          storyIndexPath: 'stories/lyra/index.json',
          galleryPath: 'galleries/lyra.json',
          availableGalleryImageCount: 2,
        },
      ],
    },
    [`${base}/galleries/index.json`]: { entries: [] },
    [`${base}/stories/index.json`]: {
      items: [
        {
          pilotId: 'lyra',
          manifestPath: 'stories/lyra/manifest.json',
          chapterCount: 1,
        },
      ],
    },
    [`${base}/profiles/lyra.json`]: {
      displayName: 'Lyra',
      fullName: 'Lyra Voss',
      gender: 'Nữ',
      role: 'Đặc biệt',
      personality: 'Linh hoạt',
      shortDescription: 'Lyra desc',
      characterQuote: 'Lyra quote',
      specialties: ['Recon'],
      origin: 'Nebula',
      biography: { text: '' },
      story: { available: true },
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
    [`${base}/stories/lyra/manifest.json`]: {
      pilotId: 'lyra',
      chapters: [
        {
          chapterNumber: 1,
          title: 'Khởi đầu',
          path: 'stories/lyra/ch1.json',
          editorialStatus: 'APPROVED',
        },
      ],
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

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  clearPilotLibraryMemoryCache();
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: 360,
  });
  useGameStore.setState({
    screen: 'HANGAR',
    activeTab: 'library',
    language: 'vi',
    battle: null,
    libraryWideView: false,
  });
  container = document.createElement('div');
  container.style.width = '360px';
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

describe('CHAR-5 — Library phone layout (< 1024px)', () => {
  it('1) at 360px, list renders 2 columns with name + class chip in one row', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    const grid = container!.querySelector('[data-testid="library-mobile-grid"]')!;
    expect(grid).not.toBeNull();
    expect(grid.className).toContain('grid-cols-2');

    const cards = Array.from(
      grid.querySelectorAll<HTMLButtonElement>('[data-testid^="library-mobile-pilot-card-"]'),
    );
    expect(cards.map((c) => c.getAttribute('data-testid'))).toEqual([
      'library-mobile-pilot-card-lyra',
      'library-mobile-pilot-card-alviss',
    ]);

    const row1 = container!.querySelector('[data-testid="library-mobile-card-row1-lyra"]')!;
    expect(row1.className).toContain('flex');
    expect(row1.className).toContain('justify-between');
    expect(row1.querySelector('[data-testid="library-mobile-card-name-lyra"]')?.textContent).toBe(
      'Lyra',
    );
    expect(row1.querySelector('[data-testid="library-mobile-card-class-lyra"]')?.textContent).toBe(
      'Đặc biệt',
    );

    const chips = container!.querySelector('[data-testid="library-mobile-role-chips"]')!;
    expect(chips.className).toContain('flex-nowrap');
    expect(container!.querySelector('[data-testid="library-wide-btn"]')?.className).toContain(
      'hidden lg:inline-flex',
    );
  });

  it('2) tapping a card opens detail and back returns to list', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-mobile-pilot-card-lyra"]')!
        .click();
    });

    const detail = container!.querySelector('[data-testid="library-mobile-detail"]');
    expect(detail).not.toBeNull();
    expect(container!.querySelector('[data-testid="library-mobile-list"]')).toBeNull();
    expect(container!.querySelector('[data-testid="library-mobile-dots"]')).not.toBeNull();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-mobile-stage"]')!
        .click();
    });
    expect(container!.querySelector('[data-testid="library-fullscreen-viewer"]')).not.toBeNull();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="fullscreen-close-btn"]')!
        .click();
    });
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-mobile-back"]')!
        .click();
    });

    expect(container!.querySelector('[data-testid="library-mobile-list"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="library-mobile-detail"]')).toBeNull();
  });

  it('3) sticky tabs switch between Overview, Story, and Gallery', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-mobile-pilot-card-lyra"]')!
        .click();
    });

    const stickyTabs = container!.querySelector('[data-testid="library-mobile-sticky-tabs"]')!;
    expect(stickyTabs.className).toContain('sticky top-0');
    expect(container!.querySelector('[data-testid="library-overview-tab"]')).not.toBeNull();

    const storyTab = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-mobile-tab-story"]',
    )!;
    expect(storyTab.textContent).toContain('1');
    await act(async () => {
      storyTab.click();
    });
    expect(container!.querySelector('[data-testid="story-mobile-chapter-1"]')).not.toBeNull();

    const galleryTab = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-mobile-tab-gallery"]',
    )!;
    expect(galleryTab.textContent).toContain('2');
    await act(async () => {
      galleryTab.click();
    });
    expect(container!.querySelector('[data-testid="gallery-mobile-grid"]')).not.toBeNull();
  });
});
