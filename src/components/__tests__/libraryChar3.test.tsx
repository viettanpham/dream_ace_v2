// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryView } from '../library/LibraryView';
import {
  CHANNEL_URLS,
  STORY_PROGRESS_STORAGE_KEY,
  clearPilotLibraryMemoryCache,
  getStoryEditorialBadge,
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
  const base = 'https://cdn.example/releases/r-c3';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-c3',
      releaseCommitSha: 'sha-c3',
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
          pilotId: 'valentine',
          personaCode: 'C08',
          displayName: 'Valentine',
          fullName: 'Valentine Cruz',
          profilePath: 'profiles/valentine.json',
          storyAvailable: true,
          galleryPath: 'galleries/valentine.json',
          availableGalleryImageCount: 2,
        },
        {
          pilotId: 'lyra',
          personaCode: 'C06',
          displayName: 'Lyra',
          fullName: 'Lyra Voss',
          profilePath: 'profiles/lyra.json',
          storyAvailable: false,
          galleryPath: 'galleries/lyra.json',
          availableGalleryImageCount: 1,
        },
      ],
    },
    [`${base}/galleries/index.json`]: { entries: [] },
    [`${base}/stories/index.json`]: {
      items: [
        {
          pilotId: 'valentine',
          manifestPath: 'stories/valentine/manifest.json',
          chapterCount: 3,
        },
      ],
      emptyState: 'Nội dung truyện đang được phát triển.',
    },
    [`${base}/profiles/valentine.json`]: {
      displayName: 'Valentine',
      fullName: 'Valentine Cruz',
      gender: 'Nữ',
      role: 'Hỗ trợ',
      personality: 'Ấm áp',
      shortDescription: 'Valentine desc',
      characterQuote: 'Không ai bị bỏ lại.',
      specialties: [],
      origin: 'Orbital',
      biography: { text: '' },
      story: { available: true },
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
    [`${base}/galleries/valentine.json`]: {
      images: [
        {
          assetId: 'val-1',
          order: 1,
          category: 'portrait',
          width: 900,
          height: 1200,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/val-1-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/val-1-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/val-1-card.webp', width: 400, height: 520 },
          },
        },
        {
          assetId: 'val-2',
          order: 2,
          category: 'combat',
          width: 1200,
          height: 900,
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/val-2-full.webp',
          thumbnails: {
            square: { cdnPath: 'images/val-2-sq.webp', width: 256, height: 256 },
            card: { cdnPath: 'images/val-2-card.webp', width: 400, height: 520 },
          },
        },
      ],
    },
    [`${base}/galleries/lyra.json`]: { images: [] },
    [`${base}/stories/valentine/manifest.json`]: {
      pilotId: 'valentine',
      chapters: [
        {
          chapterNumber: 1,
          title: 'Khởi đầu trên Elysia',
          editorialStatus: 'PROVISIONAL',
          path: 'chapter-01.json',
          wordCount: 1850,
          readingTimeMinutes: 8,
        },
        {
          chapterNumber: 2,
          title: 'Ánh đèn trạm Orbital',
          editorialStatus: 'APPROVED',
          path: 'chapter-02.json',
          wordCount: 2100,
          readingTimeMinutes: 10,
        },
        {
          chapterNumber: 3,
          title: 'Lời hứa cuối cùng',
          editorialStatus: 'DRAFT_REVIEW',
          path: 'chapter-03.json',
          wordCount: 1400,
          readingTimeMinutes: 6,
        },
      ],
    },
    [`${base}/stories/valentine/chapter-01.json`]: {
      title: 'Khởi đầu trên Elysia',
      wordCount: 1850,
      readingTimeMinutes: 8,
      blocks: [
        { type: 'heading', level: 2, text: '01. Elysia — Vành đai băng' },
        { type: 'paragraph', text: 'Ánh sao lạnh chiếu qua khung kính buồng lái.' },
        {
          type: 'scene',
          sceneTitle: 'Elysia giữa vành đai tiểu hành tinh',
          caption: 'Con tàu lướt qua mây bụi sáng bạc.',
          artworkUrl: null,
        },
      ],
    },
    [`${base}/stories/valentine/chapter-02.json`]: {
      title: 'Ánh đèn trạm Orbital',
      wordCount: 2100,
      readingTimeMinutes: 10,
      blocks: [{ type: 'paragraph', text: 'Nội dung chương hai.' }],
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

describe('CHAR-3 — Library Story tab, StoryReader, and Gallery tab', () => {
  it('1) maps editorialStatus badges: PROVISIONAL -> Bản tạm, APPROVED -> Đã duyệt, other -> Đang hoàn thiện', async () => {
    expect(getStoryEditorialBadge('PROVISIONAL').tone).toBe('amber');
    expect(getStoryEditorialBadge('APPROVED').tone).toBe('green');
    expect(getStoryEditorialBadge('REVIEW').tone).toBe('blue');

    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-story"]')!
        .click();
    });

    const b1 = container!.querySelector('[data-testid="story-status-badge-1"]')!;
    const b2 = container!.querySelector('[data-testid="story-status-badge-2"]')!;
    const b3 = container!.querySelector('[data-testid="story-status-badge-3"]')!;

    expect(b1.textContent).toBe('Bản tạm');
    expect(b1.className).toContain('amber');
    expect(b2.textContent).toBe('Đã duyệt');
    expect(b2.className).toContain('emerald');
    expect(b3.textContent).toBe('Đang hoàn thiện');
    expect(b3.className).toContain('sky');
    expect(container!.textContent).toContain('1850 chữ · khoảng 8 phút đọc');
  });

  it('2) StoryReader renders heading, paragraph, and scene caption card without any <img>', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-story"]')!
        .click();
    });
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="story-read-cta"]')!
        .click();
    });
    await flushAsync();

    const overlay = container!.querySelector('[data-testid="story-reader-overlay"]')!;
    expect(overlay).not.toBeNull();
    expect(overlay.querySelector('h2')?.textContent).toBe(
      '01. Elysia — Vành đai băng',
    );
    expect(overlay.textContent).toContain('Ánh sao lạnh chiếu qua khung kính buồng lái.');

    const sceneCard = overlay.querySelector('[data-testid="story-scene-card"]')!;
    expect(sceneCard).not.toBeNull();
    expect(sceneCard.textContent).toContain('Elysia giữa vành đai tiểu hành tinh');
    expect(sceneCard.textContent).toContain('Con tàu lướt qua mây bụi sáng bạc.');
    expect(overlay.querySelector('img')).toBeNull();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container!.querySelector('[data-testid="story-reader-overlay"]'),
    ).toBeNull();
  });

  it('3) saves reading progress and shows "Đọc tiếp · Chương k" (plus emptyState for pilot without story)', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-story"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="story-read-cta"]')?.textContent,
    ).toContain('Bắt đầu đọc');

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="story-chapter-2"]')!
        .click();
    });
    await flushAsync();

    const stored = JSON.parse(
      localStorage.getItem(STORY_PROGRESS_STORAGE_KEY) || '{}',
    ) as Record<string, { chapterNumber: number }>;
    expect(stored.valentine?.chapterNumber).toBe(2);

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="story-reader-close"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="story-read-cta"]')?.textContent,
    ).toContain('Đọc tiếp · Chương 2');

    // Switch to Lyra (no story)
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-pilot-card-lyra"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="story-empty-state"]')?.textContent,
    ).toContain('Nội dung truyện đang được phát triển.');
  });

  it('4) clicking a thumb in Gallery tab switches the center stage image & reuses square -> card -> full fallback', async () => {
    installMockFetch();
    await act(async () => {
      root!.render(createElement(LibraryView));
    });
    await flushAsync();

    expect(
      container!.querySelector('[data-testid="library-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-c3/images/val-1-full.webp');

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="library-tab-gallery"]')!
        .click();
    });

    const thumb2 = container!.querySelector<HTMLButtonElement>(
      '[data-testid="gallery-thumb-val-2"]',
    )!;
    const thumbImg = thumb2.querySelector('img')!;
    expect(thumbImg.getAttribute('src')).toBe(
      'https://cdn.example/releases/r-c3/images/val-2-sq.webp',
    );
    await act(async () => {
      thumbImg.dispatchEvent(new Event('error'));
    });
    expect(thumb2.querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.example/releases/r-c3/images/val-2-card.webp',
    );

    await act(async () => {
      thumb2.click();
    });
    expect(
      container!.querySelector('[data-testid="library-stage-image"]')?.getAttribute('src'),
    ).toBe('https://cdn.example/releases/r-c3/images/val-2-full.webp');
  });
});
