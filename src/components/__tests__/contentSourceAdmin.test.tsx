// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentSourceAdminBlock } from '../admin/ContentSourceAdminBlock';
import {
  CHANNEL_URLS,
  CONTENT_SOURCE_STORAGE_KEY,
  clearPilotLibraryMemoryCache,
  getContentSourceChoice,
  subscribePilotLibraryReload,
} from '../../engine/pilotLibrary';
import { useGameStore } from '../../store/useGameStore';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { searchAdminSections } from '../../utils/adminSearch';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeJsonResponse(data: unknown, ok = true, status = ok ? 200 : 500) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeChannelPayload(
  headTag: string,
  commit: string,
  date: string,
  counts: Record<string, number>,
  history: Array<Record<string, unknown>> = [],
) {
  return {
    schema: 'starfront-content-channel-v2',
    releaseTag: headTag,
    releaseCommitSha: commit,
    releaseBaseUrl: `https://cdn.example/${headTag}`,
    releaseManifestUrl: 'manifest.json',
    rawReleaseBaseUrl: `https://cdn.example/${headTag}`,
    date,
    note: `${headTag} note`,
    counts,
    history,
  };
}

function installChannelFetch(opts?: { getStableTag?: () => string }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url === CHANNEL_URLS.stable.raw) {
      const tag = opts?.getStableTag ? opts.getStableTag() : 'v4.1-assets-r4.1';
      return makeJsonResponse(
        makeChannelPayload(
          tag,
          'abcdef1234567',
          '2026-11-20',
          { pilots: 12, images: 297, chapters: 4 },
          [
            {
              releaseTag: 'v4.0-assets-r4.0',
              releaseCommitSha: '1111222333444',
              releaseBaseUrl: 'https://cdn.example/v4.0-assets-r4.0',
              releaseManifestUrl: 'manifest.json',
              rawReleaseBaseUrl: 'https://cdn.example/v4.0-assets-r4.0',
              date: '2026-11-01',
              note: 'Previous stable',
              counts: { pilots: 10, images: 240, chapters: 2 },
            },
          ],
        ),
      );
    }
    if (url === CHANNEL_URLS.preview.raw) {
      return makeJsonResponse(
        makeChannelPayload(
          'v4.2-preview-r1',
          '9998887776665',
          '2026-11-22',
          { pilots: 12, images: 310, chapters: 6 },
          [],
        ),
      );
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

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  clearPilotLibraryMemoryCache();
  localStorage.clear();
  useGameStore.setState({ language: 'vi' });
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

describe('CHAR-6 — ContentSourceAdminBlock', () => {
  it('1) default choice is auto and search finds contentSource in system tab', async () => {
    installChannelFetch();
    await act(async () => {
      root!.render(createElement(ContentSourceAdminBlock));
    });
    await flushAsync();

    const autoRadio = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-content-source-radio-auto"]',
    )!;
    expect(autoRadio.checked).toBe(true);
    expect(getContentSourceChoice()).toEqual({ mode: 'auto' });

    expect(
      container!.querySelector('[data-testid="admin-content-source-current-tag"]')
        ?.textContent,
    ).toBe('v4.1-assets-r4.1');
    expect(
      container!.querySelector('[data-testid="admin-content-source-live"]')
        ?.textContent,
    ).toContain('v4.1-assets-r4.1 · 12 pilot · 297 ảnh');

    const results = searchAdminSections(
      'nguon noi dung',
      (key) => VI_TRANSLATIONS[key] ?? key,
    );
    expect(results.some((r) => r.id === 'contentSource' && r.tab === 'system')).toBe(
      true,
    );
  });

  it('2) choosing a tag and clicking Apply writes choice and notifies Library reload', async () => {
    installChannelFetch();
    const onReload = vi.fn();
    const unsub = subscribePilotLibraryReload(onReload);

    await act(async () => {
      root!.render(createElement(ContentSourceAdminBlock));
    });
    await flushAsync();

    const select = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-content-source-select"]',
    )!;
    await act(async () => {
      select.value = 'v4.0-assets-r4.0';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const tagRadio = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-content-source-radio-tag"]',
    )!;
    expect(tagRadio.checked).toBe(true);
    expect(
      container!.querySelector('[data-testid="admin-content-source-live"]')
        ?.textContent,
    ).toContain('v4.0-assets-r4.0 · 10 pilot · 240 ảnh');

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-content-source-apply-btn"]')!
        .click();
    });

    expect(
      JSON.parse(localStorage.getItem(CONTENT_SOURCE_STORAGE_KEY) || '{}'),
    ).toEqual({ mode: 'tag', tag: 'v4.0-assets-r4.0' });
    expect(onReload).toHaveBeenCalledTimes(1);
    unsub();
  });

  it('3) Check for updates shows the new tag message when a newer release appears', async () => {
    let stableTag = 'v4.1-assets-r4.1';
    installChannelFetch({ getStableTag: () => stableTag });

    await act(async () => {
      root!.render(createElement(ContentSourceAdminBlock));
    });
    await flushAsync();

    // When channel is unchanged -> up to date
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-content-source-check-btn"]')!
        .click();
    });
    await flushAsync();
    expect(
      container!.querySelector('[data-testid="admin-content-source-check-msg"]')
        ?.textContent,
    ).toBe('Đã là bản mới nhất');

    // When channel updates to a new release -> shows new tag message
    stableTag = 'v4.2-assets-r4.2';
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-content-source-check-btn"]')!
        .click();
    });
    await flushAsync();
    expect(
      container!.querySelector('[data-testid="admin-content-source-check-msg"]')
        ?.textContent,
    ).toBe('Có bản mới: v4.2-assets-r4.2');
  });
});
