// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryView } from '../library/LibraryView';
import { PILOT_PERSONAS } from '../../data/pilotPersonas';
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
  const base = 'https://cdn.example/releases/r-c7b';
  const personaEntries = Object.entries(PILOT_PERSONAS);
  const pilotEntries = personaEntries.map(([id, p]) => ({
    pilotId: id,
    personaCode: p.code,
    displayName: p.callsign,
    fullName: p.title,
    profilePath: `profiles/${id}.json`,
    storyAvailable: false,
    galleryPath: `galleries/${id}.json`,
    availableGalleryImageCount: id === 'lyra' ? 2 : 0,
  }));

  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-c7b',
      releaseCommitSha: 'sha-c7b',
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
    [`${base}/profiles/index.json`]: { entries: pilotEntries },
    [`${base}/galleries/index.json`]: {
      entries: [
        { id: 'm01-gideon', galleryPath: 'galleries/m01-gideon.json' },
        { id: 'm05-dahlia', galleryPath: 'galleries/m05-dahlia.json' },
        { id: 'l1-varnus', galleryPath: 'galleries/l1-varnus.json' },
      ],
    },
    [`${base}/stories/index.json`]: { entries: [] },
    [`${base}/galleries/m01-gideon.json`]: {
      images: [
        {
          assetId: 'gideon-1',
          order: 1,
          category: 'portrait',
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/gideon-1.webp',
        },
      ],
    },
    [`${base}/galleries/m05-dahlia.json`]: {
      images: [
        {
          assetId: 'dahlia-1',
          order: 1,
          category: 'CORE_PORTRAIT',
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/dahlia-1.webp',
        },
        {
          assetId: 'dahlia-2',
          order: 2,
          category: 'OUTFIT_001',
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/dahlia-2.webp',
        },
      ],
    },
    [`${base}/galleries/l1-varnus.json`]: {
      images: [
        {
          assetId: 'varnus-1',
          order: 1,
          category: 'CORE_FULLBODY',
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/varnus-1.webp',
        },
      ],
    },
  };

  for (const [id, p] of personaEntries) {
    routes[`${base}/profiles/${id}.json`] = {
      displayName: p.callsign,
      fullName: p.title,
      gender: id === 'lyra' ? 'Nữ' : 'Nam',
      role: p.role,
      personality: p.title,
      shortDescription: '',
      characterQuote: p.callsign,
      specialties: [],
      origin: 'VSS',
      biography: { text: '' },
      story: { available: false },
    };
    routes[`${base}/galleries/${id}.json`] =
      id === 'lyra'
        ? {
            images: [
              {
                assetId: `${id}-1`,
                order: 1,
                category: 'portrait',
                cdnStatus: 'VERIFIED',
                cdnPath: `images/${id}-1.webp`,
              },
              {
                assetId: `${id}-2`,
                order: 2,
                category: 'combat',
                cdnStatus: 'VERIFIED',
                cdnPath: `images/${id}-2.webp`,
              },
            ],
          }
        : { images: [] };
  }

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

async function renderLibrary(root: Root) {
  await act(async () => {
    root.render(createElement(LibraryView));
  });
  await flushAsync();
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

describe('CHAR-7b — Library Managers, Enemy Roster & Grouped Viewer', () => {
  it('1) sub-tabs show the 3 character counts 12 / 20 / 24', async () => {
    installMockFetch();
    await renderLibrary(root!);

    expect(
      container!.querySelector('[data-testid="library-subtab-pilots"]')?.textContent,
    ).toContain('Phi công · 12');
    expect(
      container!.querySelector('[data-testid="library-subtab-managers"]')?.textContent,
    ).toContain('Trưởng căn cứ · 20');
    expect(
      container!.querySelector('[data-testid="library-subtab-enemy"]')?.textContent,
    ).toContain('Phe địch · 24');
  });

  it('2) domain chip filters managers and renders all buffs for m05-dahlia', async () => {
    installMockFetch();
    await renderLibrary(root!);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-subtab-managers"]')!
        .click();
    });

    expect(
      container!.querySelectorAll('[data-testid^="library-roster-card-"]').length,
    ).toBe(20);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-domain-chip-economy"]')!
        .click();
    });

    const economyCards = container!.querySelectorAll(
      '[data-testid^="library-roster-card-"]',
    );
    expect(economyCards.length).toBe(4);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-roster-card-m05-dahlia"]')!
        .click();
    });

    expect(
      container!.querySelectorAll('[data-testid^="roster-buff-card-"]').length,
    ).toBe(3);
  });

  it('3) enemy manager "Đối xứng" link switches to Trưởng căn cứ and selects VSS manager', async () => {
    installMockFetch();
    await renderLibrary(root!);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-subtab-enemy"]')!
        .click();
    });
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-enemy-chip-enemy_manager"]')!
        .click();
    });
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-roster-card-e01-garrick"]')!
        .click();
    });

    const mirrorBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="roster-mirror-link"]',
    )!;
    expect(mirrorBtn.textContent).toContain('Đối xứng:');
    expect(mirrorBtn.textContent).toContain('M01');

    await act(async () => {
      mirrorBtn.click();
    });

    expect(
      container!
        .querySelector('[data-testid="library-subtab-managers"]')
        ?.getAttribute('aria-current'),
    ).toBe('page');
    expect(
      container!.querySelector('[data-testid="library-right-panel"]')?.textContent,
    ).toContain('Gideon');
    expect(
      container!.querySelector('[data-testid="roster-mirror-link"]')?.textContent,
    ).toContain('Đối thủ bên địch:');
  });

  it('4) character without images shows "Sắp có ảnh", disables fullscreen, and renders no <img>', async () => {
    installMockFetch();
    await renderLibrary(root!);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-subtab-managers"]')!
        .click();
    });

    const emptyCard = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-roster-card-m02-isolde"]',
    )!;
    expect(emptyCard.textContent).toContain('Sắp có ảnh');
    expect(emptyCard.querySelectorAll('img').length).toBe(0);

    await act(async () => {
      emptyCard.click();
    });

    const emptyStage = container!.querySelector('[data-testid="library-no-image"]')!;
    expect(emptyStage.textContent).toContain('Ảnh sẽ sớm được cập nhật');
    expect(emptyStage.querySelectorAll('img').length).toBe(0);
    expect(
      container!.querySelector('[data-testid="library-stage-image"]'),
    ).toBeNull();
    expect(
      container!.querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
        .disabled,
    ).toBe(true);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-gallery"]')!
        .click();
    });
    const galleryEmpty = container!.querySelector('[data-testid="gallery-empty-state"]')!;
    expect(galleryEmpty.textContent).toContain('Ảnh sẽ sớm được cập nhật');
    expect(galleryEmpty.querySelectorAll('img').length).toBe(0);
  });

  it('5) viewer section checkbox selects whole group and updates playlist count', async () => {
    installMockFetch();
    await renderLibrary(root!);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-fullscreen-btn"]')!
        .click();
    });

    const charsBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="fullscreen-pilots-btn"]',
    )!;
    expect(charsBtn.textContent).toContain('Nhân vật (1)');

    await act(async () => {
      charsBtn.click();
    });

    expect(
      container!.querySelector('[data-testid="fullscreen-pilot-option-m02-isolde"]'),
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="fullscreen-pilots-footer"]')?.textContent,
    ).toContain('Đang phát: 1 nhân vật · 2 ảnh');

    await act(async () => {
      container!
        .querySelector<HTMLInputElement>('[data-testid="fullscreen-group-checkbox-vss_manager"]')!
        .click();
    });

    expect(
      container!.querySelector('[data-testid="fullscreen-pilots-footer"]')?.textContent,
    ).toContain('Đang phát: 3 nhân vật · 5 ảnh');
  });

  it('gallery filter folds slot categories into Core / Outfit for managers and enemy', async () => {
    installMockFetch();
    await renderLibrary(root!);
    const click = async (testId: string) => {
      await act(async () => {
        container!.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!.click();
      });
      await flushAsync();
    };
    const chips = () =>
      Array.from(container!.querySelectorAll('[data-testid^="gallery-chip-"]')).map((el) =>
        el.getAttribute('data-testid'),
      );

    await click('library-subtab-managers');
    await click('library-roster-card-m05-dahlia');
    await click('library-tab-gallery');
    expect(chips()).toEqual(['gallery-chip-all', 'gallery-chip-Core', 'gallery-chip-Outfit']);
    await click('gallery-chip-Outfit');
    expect(container!.querySelector('[data-testid="gallery-thumb-dahlia-2"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="gallery-thumb-dahlia-1"]')).toBeNull();

    await click('library-subtab-enemy');
    await click('library-roster-card-l1-varnus');
    await click('library-tab-gallery');
    expect(chips()).toEqual(['gallery-chip-all', 'gallery-chip-Core']);
  });
});
