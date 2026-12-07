// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HangarScreen } from '../HangarScreen';
import { LibraryView } from '../library/LibraryView';
import {
  CHANNEL_URLS,
  clearPilotLibraryMemoryCache,
  sortPilotsFemaleFirst,
  type PilotLibraryEntry,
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
  const base = 'https://cdn.example/releases/r-lv1';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-lv1',
      releaseCommitSha: 'sha-lv1',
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
          storyAvailable: false,
          galleryPath: 'galleries/lyra.json',
          availableGalleryImageCount: 2,
        },
        {
          pilotId: 'marcus',
          personaCode: 'C03',
          displayName: 'Marcus',
          fullName: 'Marcus Sterling',
          profilePath: 'profiles/marcus.json',
          storyAvailable: false,
          galleryPath: 'galleries/marcus.json',
          availableGalleryImageCount: 1,
        },
        {
          pilotId: 'valentine',
          personaCode: 'C08',
          displayName: 'Valentine',
          fullName: 'Valentine Cruz',
          profilePath: 'profiles/valentine.json',
          storyAvailable: false,
          galleryPath: 'galleries/valentine.json',
          availableGalleryImageCount: 1,
        },
      ],
    },
    [`${base}/galleries/index.json`]: { entries: [] },
    [`${base}/stories/index.json`]: { entries: [] },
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
    [`${base}/profiles/marcus.json`]: {
      displayName: 'Marcus',
      fullName: 'Marcus Sterling',
      gender: 'Nam',
      role: 'Toàn diện',
      personality: 'Bản lĩnh',
      shortDescription: 'Marcus desc',
      characterQuote: 'Marcus quote',
      specialties: [],
      origin: 'Center',
      biography: { text: '' },
      story: { available: false },
    },
    [`${base}/profiles/valentine.json`]: {
      displayName: 'Valentine',
      fullName: 'Valentine Cruz',
      gender: 'female',
      role: 'Hỗ trợ',
      personality: 'Ấm áp',
      shortDescription: 'Valentine desc',
      characterQuote: 'Valentine quote',
      specialties: [],
      origin: 'Orbital',
      biography: { text: '' },
      story: { available: false },
    },
    [`${base}/galleries/alviss.json`]: {
      images: [
        {
          assetId: 'alv-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alviss-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/alviss-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/alviss-card.webp', width: 400, height: 520 },
          },
        },
      ],
    },
    [`${base}/galleries/lyra.json`]: {
      images: [
        {
          assetId: 'lyra-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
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
          width: 1200,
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
    [`${base}/galleries/marcus.json`]: {
      images: [
        {
          assetId: 'mar-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/marcus-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/marcus-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/marcus-card.webp', width: 400, height: 520 },
          },
        },
      ],
    },
    [`${base}/galleries/valentine.json`]: {
      images: [
        {
          assetId: 'val-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/val-full.webp',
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

describe('LIB-VIEW-1 — Wide view, thumb fallback, female first, fullscreen viewer', () => {
  it('1) toggling "Xem rộng" hides nav + wide button switches label, Esc restores', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(HangarScreen));
    });
    await flushAsync();

    expect(container!.querySelector('aside')).not.toBeNull();
    const wideBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-wide-btn"]',
    )!;
    expect(wideBtn.textContent).toContain('Xem rộng');

    await act(async () => {
      wideBtn.click();
    });

    expect(useGameStore.getState().libraryWideView).toBe(true);
    expect(container!.querySelector('[aria-label="Base navigation"]')).toBeNull();
    expect(container!.querySelector('[aria-label="Mobile navigation"]')).toBeNull();
    expect(
      container!.querySelector('[data-testid="library-exit-wide-btn"]'),
    ).not.toBeNull();
    expect(wideBtn.textContent).toContain('Thu nhỏ');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(useGameStore.getState().libraryWideView).toBe(false);
    expect(container!.querySelector('[aria-label="Base navigation"]')).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="library-exit-wide-btn"]'),
    ).toBeNull();
  });

  it('2) onError of a square thumb falls back card -> full before the code tile', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    const marcusCard = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-pilot-card-marcus"]',
    )!;
    expect(marcusCard.querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.example/releases/r-lv1/images/marcus-sq.webp',
    );

    // square fails -> card
    await act(async () => {
      marcusCard.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(marcusCard.querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.example/releases/r-lv1/images/marcus-card.webp',
    );

    // card fails -> full
    await act(async () => {
      marcusCard.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(marcusCard.querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.example/releases/r-lv1/images/marcus-full.webp',
    );

    // full fails -> code tile C03
    await act(async () => {
      marcusCard.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(marcusCard.querySelector('img')).toBeNull();
    expect(
      marcusCard.querySelector('[data-testid="pilot-thumb-code-tile"]')?.textContent,
    ).toBe('C03');
  });

  it('3) female pilots sort before male ones with the old order kept inside each group', () => {
    const mk = (pilotId: string, gender: string): PilotLibraryEntry =>
      ({
        pilotId,
        personaCode: '',
        displayName: pilotId,
        fullName: pilotId,
        profilePath: '',
        storyAvailable: false,
        galleryPath: '',
        availableGalleryImageCount: 0,
        profile: {
          displayName: pilotId,
          fullName: pilotId,
          gender,
          role: '',
          personality: '',
          shortDescription: '',
          characterQuote: '',
          specialties: [],
          origin: '',
          biography: { text: '' },
          story: { available: false },
        },
        images: [],
        story: null,
        persona: null,
      }) as PilotLibraryEntry;

    const sorted = sortPilotsFemaleFirst([
      mk('m1', 'Nam'),
      mk('f1', 'Nữ'),
      mk('m2', 'male'),
      mk('f2', 'nu'),
      mk('f3', 'F'),
      mk('f4', 'female'),
    ]);

    expect(sorted.map((p) => p.pilotId)).toEqual(['f1', 'f2', 'f3', 'f4', 'm1', 'm2']);
  });

  it('4) the default selected pilot is the first of the sorted list (female first)', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    const cardIds = Array.from(
      container!.querySelectorAll('[data-testid^="library-pilot-card-"]'),
    ).map((el) => el.getAttribute('data-testid'));

    expect(cardIds).toEqual([
      'library-pilot-card-lyra',
      'library-pilot-card-valentine',
      'library-pilot-card-alviss',
      'library-pilot-card-marcus',
    ]);

    // Default active pilot should be Lyra (first female pilot in sorted array)
    expect(
      container!.querySelector('[data-testid="library-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-lv1/images/lyra-1-full.webp');
  });

  it('5) the fullscreen button opens the viewer and ←/→ change the image', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    const fsBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-fullscreen-btn"]',
    )!;
    await act(async () => {
      fsBtn.click();
    });

    const viewer = container!.querySelector('[data-testid="library-fullscreen-viewer"]');
    expect(viewer).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 02');
    expect(
      container!.querySelector('[data-testid="fullscreen-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-lv1/images/lyra-1-full.webp');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('02 / 02');
    expect(
      container!.querySelector('[data-testid="fullscreen-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-lv1/images/lyra-2-full.webp');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    expect(
      container!.querySelector('[data-testid="fullscreen-counter"]')?.textContent,
    ).toContain('01 / 02');
  });

  it('6) Esc closes the viewer on the same image', async () => {
    installMockFetch();

    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    // Advance stage image to lyra-2 before opening fullscreen
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-next-image"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="library-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-lv1/images/lyra-2-full.webp');

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="library-fullscreen-viewer"]'),
    ).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container!.querySelector('[data-testid="library-fullscreen-viewer"]'),
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="library-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-lv1/images/lyra-2-full.webp');
  });
});
