// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HangarScreen } from '../HangarScreen';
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

function installMockLibraryFetch() {
  const base = 'https://cdn.example/releases/r-test';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-test',
      releaseCommitSha: 'sha-test',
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
          storyAvailable: true,
          galleryPath: 'galleries/alviss.json',
          availableGalleryImageCount: 2,
        },
        {
          pilotId: 'victor',
          personaCode: 'C04',
          displayName: 'Victor',
          fullName: 'Victor Kroll',
          profilePath: 'profiles/victor.json',
          storyAvailable: false,
          galleryPath: 'galleries/victor.json',
          availableGalleryImageCount: 1,
        },
        {
          pilotId: 'valentine',
          personaCode: 'C08',
          displayName: 'Valentine',
          fullName: 'Valentine Cruz',
          profilePath: 'profiles/valentine.json',
          storyAvailable: true,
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
      shortDescription: 'Phi công tiên phong tốc độ cao.',
      characterQuote: 'Không có gió nào cản nổi cánh bay này.',
      specialties: ['Không chiến', 'Đột kích'],
      origin: 'Vành đai Bắc',
      biography: { text: 'Tiểu sử Alviss' },
      story: { available: true },
    },
    [`${base}/profiles/victor.json`]: {
      displayName: 'Victor',
      fullName: 'Victor Kroll',
      gender: 'Nam',
      role: 'Phòng thủ',
      personality: 'Bình tĩnh',
      shortDescription: 'Lá chắn thép tiền tuyến.',
      characterQuote: 'Giữ vững đội hình.',
      specialties: ['Phòng thủ'],
      origin: 'Pháo đài Đông',
      biography: { text: 'Tiểu sử Victor' },
      story: { available: false },
    },
    [`${base}/profiles/valentine.json`]: {
      displayName: 'Valentine',
      fullName: 'Valentine Cruz',
      gender: 'Nữ',
      role: 'Hỗ trợ',
      personality: 'Ấm áp',
      shortDescription: 'Hồi phục và lá chắn hỗ trợ.',
      characterQuote: 'Không ai bị bỏ lại.',
      specialties: ['Medic', 'Khiên'],
      origin: 'Trạm Y Tế Orbital',
      biography: { text: 'Tiểu sử Valentine' },
      story: { available: true },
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
          cdnPath: 'images/alviss-1.webp',
          thumbnails: {
            square: { cdnPath: 'images/alviss-1-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/alviss-1-card.webp', width: 400, height: 520 },
          },
        },
        {
          assetId: 'alv-2',
          order: 2,
          category: 'combat',
          width: 1200,
          height: 900,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alviss-2.webp',
        },
      ],
    },
    [`${base}/galleries/victor.json`]: {
      images: [
        {
          assetId: 'vic-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/victor-1.webp',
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
          cdnPath: 'images/valentine-1.webp',
        },
      ],
    },
    [`${base}/stories/alviss/manifest.json`]: {
      pilotId: 'alviss',
      chapters: [{ chapterNumber: 1, title: 'Khởi hành', editorialStatus: 'FINAL', path: 'ch1.json' }],
    },
    [`${base}/stories/valentine/manifest.json`]: {
      pilotId: 'valentine',
      chapters: [{ chapterNumber: 1, title: 'Đêm trực', editorialStatus: 'FINAL', path: 'ch1.json' }],
    },
  };

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url in routes) {
      return makeJsonResponse(routes[url]);
    }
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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  clearPilotLibraryMemoryCache();
  localStorage.clear();
  useGameStore.setState({
    screen: 'HANGAR',
    activeTab: 'gear',
    language: 'vi',
    battle: null,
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

describe('CHAR-2 — Library sidebar & Pilot desktop screen', () => {
  it('1) sidebar shows "Thư viện" and opens LibraryView', async () => {
    installMockLibraryFetch();

    await act(async () => {
      root!.render(createElement(HangarScreen));
    });

    const navBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="nav-desktop-library"]',
    );
    expect(navBtn).not.toBeNull();
    expect(navBtn!.textContent).toContain('Thư viện');

    await act(async () => {
      navBtn!.click();
    });
    await flushAsync();

    expect(useGameStore.getState().activeTab).toBe('library');
    expect(
      container!.querySelector('[data-testid="library-view"]'),
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="library-pilot-card-alviss"]'),
    ).not.toBeNull();
  });

  it('2) role filter + search reduce the list', async () => {
    installMockLibraryFetch();
    useGameStore.setState({ activeTab: 'library' });

    await act(async () => {
      root!.render(createElement(HangarScreen));
    });
    await flushAsync();

    expect(
      container!.querySelectorAll('[data-testid^="library-pilot-card-"]').length,
    ).toBe(3);

    const attackChip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-role-chip-attack"]',
    )!;
    await act(async () => {
      attackChip.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="library-pilot-card-"]').length,
    ).toBe(1);
    expect(
      container!.querySelector('[data-testid="library-pilot-card-alviss"]'),
    ).not.toBeNull();

    const allChip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-role-chip-all_filter"]',
    )!;
    await act(async () => {
      allChip.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="library-pilot-card-"]').length,
    ).toBe(3);

    const searchInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="library-search"]',
    )!;
    await act(async () => {
      setInputValue(searchInput, 'Kroll');
    });
    expect(
      container!.querySelectorAll('[data-testid^="library-pilot-card-"]').length,
    ).toBe(1);
    expect(
      container!.querySelector('[data-testid="library-pilot-card-victor"]'),
    ).not.toBeNull();
  });

  it('3) collapse buttons switch to rails', async () => {
    installMockLibraryFetch();
    useGameStore.setState({ activeTab: 'library' });

    await act(async () => {
      root!.render(createElement(HangarScreen));
    });
    await flushAsync();

    expect(
      container!.querySelector('[data-testid="library-left-panel"]'),
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="library-right-panel"]'),
    ).not.toBeNull();

    const toggleLeft = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-toggle-left"]',
    )!;
    const toggleRight = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-toggle-right"]',
    )!;

    await act(async () => {
      toggleLeft.click();
      toggleRight.click();
    });

    expect(
      container!.querySelector('[data-testid="library-left-panel"]'),
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="library-left-rail"]'),
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="library-right-panel"]'),
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="library-right-rail"]'),
    ).not.toBeNull();
  });

  it('4) persona bars render 6 values', async () => {
    installMockLibraryFetch();
    useGameStore.setState({ activeTab: 'library' });

    await act(async () => {
      root!.render(createElement(HangarScreen));
    });
    await flushAsync();

    const alvissCard = container!.querySelector<HTMLButtonElement>(
      '[data-testid="library-pilot-card-alviss"]',
    )!;
    await act(async () => {
      alvissCard.click();
    });

    const bars = container!.querySelectorAll('[data-testid^="persona-stat-value-"]');
    expect(bars.length).toBe(6);

    // Alviss stats: [6, 2, 6, 2, 2, 2] -> ATK 6, DEF 2, AGI 6, ENE 2, SHD 2, LUK 2
    expect(
      container!.querySelector('[data-testid="persona-stat-value-ATK"]')?.textContent,
    ).toBe('6');
    expect(
      container!.querySelector('[data-testid="persona-stat-value-AGI"]')?.textContent,
    ).toBe('6');
    expect(
      container!.querySelector('[data-testid="persona-stat-value-DEF"]')?.textContent,
    ).toBe('2');
  });
});
