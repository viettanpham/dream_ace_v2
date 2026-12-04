// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  PILOT_PERSONAS,
  ROLE_CATEGORY_COLOR,
  ROLE_CATEGORY_LABEL,
  type PersonaRoleCategory,
} from '../../data/pilotPersonas';
import {
  CHANNEL_URLS,
  PILOT_LIBRARY_SNAPSHOT_KEY,
  clearPilotLibraryMemoryCache,
  imageUrl,
  loadChannel,
  loadLibrary,
  resolveRelease,
  type ChannelReleaseEntry,
  type FetchLike,
} from '../pilotLibrary';

function makeJsonResponse(data: unknown, ok = true, status = ok ? 200 : 500) {
  return {
    ok,
    status,
    json: async () => data,
  };
}

function makeRelease(tag: string, baseUrl: string): ChannelReleaseEntry {
  return {
    releaseTag: tag,
    releaseCommitSha: `sha-${tag}`,
    releaseBaseUrl: baseUrl,
    releaseManifestUrl: 'manifest.json',
    rawReleaseBaseUrl: baseUrl,
    counts: { pilots: 1 },
  };
}

afterEach(() => {
  clearPilotLibraryMemoryCache();
  localStorage.clear();
});

describe('CHAR-1 — pilotLibrary & pilotPersonas', () => {
  it('1) raw fails -> jsDelivr used', async () => {
    const calledUrls: string[] = [];
    const fetchMock: FetchLike = async (url) => {
      calledUrls.push(url);
      if (url === CHANNEL_URLS.stable.raw) {
        return makeJsonResponse({}, false, 503);
      }
      if (url === CHANNEL_URLS.stable.jsdelivr) {
        return makeJsonResponse({
          schema: 'starfront-content-channel-v2',
          ...makeRelease('r-100', 'https://cdn.example/r-100'),
          history: [],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const channel = await loadChannel('stable', fetchMock);
    expect(calledUrls).toEqual([CHANNEL_URLS.stable.raw, CHANNEL_URLS.stable.jsdelivr]);
    expect(channel.releaseTag).toBe('r-100');
  });

  it('2) tag choice finds a tag in preview history', async () => {
    const stableChannel = {
      schema: 'starfront-content-channel-v2',
      ...makeRelease('r-stable', 'https://cdn.example/r-stable'),
      history: [makeRelease('r-old-stable', 'https://cdn.example/r-old-stable')],
    };
    const previewChannel = {
      schema: 'starfront-content-channel-v2',
      ...makeRelease('r-preview-head', 'https://cdn.example/r-preview-head'),
      history: [
        {
          ...makeRelease('r-preview-hist-7', 'https://cdn.example/r-preview-hist-7'),
          date: '2026-11-01',
          note: 'preview snapshot',
        },
      ],
    };
    const fetchMock: FetchLike = async (url) => {
      if (url === CHANNEL_URLS.stable.raw) return makeJsonResponse(stableChannel);
      if (url === CHANNEL_URLS.preview.raw) return makeJsonResponse(previewChannel);
      return makeJsonResponse({}, false, 404);
    };

    const resolved = await resolveRelease({ mode: 'tag', tag: 'r-preview-hist-7' }, fetchMock);
    expect(resolved.releaseTag).toBe('r-preview-hist-7');
    expect(resolved.releaseBaseUrl).toBe('https://cdn.example/r-preview-hist-7');
  });

  it('3) imageUrl returns null for non-VERIFIED and falls back to full without thumbnails', () => {
    const release = makeRelease('r-1', 'https://cdn.example/releases/r-1/');

    expect(
      imageUrl(
        release,
        { cdnStatus: 'PENDING', cdnPath: 'images/alviss/01.webp' },
        'full',
      ),
    ).toBeNull();

    expect(
      imageUrl(
        release,
        {
          cdnStatus: 'VERIFIED',
          cdnPath: 'images/alviss/01.webp',
          thumbnails: {
            card: { cdnPath: 'images/alviss/01-card.webp', width: 400, height: 600 },
          },
        },
        'card',
      ),
    ).toBe('https://cdn.example/releases/r-1/images/alviss/01-card.webp');

    expect(
      imageUrl(
        release,
        { cdnStatus: 'VERIFIED', cdnPath: 'images/alviss/01.webp' },
        'square',
      ),
    ).toBe('https://cdn.example/releases/r-1/images/alviss/01.webp');
  });

  it('4) failed release load returns the snapshot with stale true', async () => {
    const r1 = makeRelease('r-good', 'https://cdn.example/r-good');
    const r2 = makeRelease('r-bad', 'https://cdn.example/r-bad');

    const goodFetch: FetchLike = async (url) => {
      const routes: Record<string, unknown> = {
        'https://cdn.example/r-good/manifest.json': {
          entries: {
            profiles: 'profiles/index.json',
            galleries: 'galleries/index.json',
            stories: 'stories/index.json',
          },
          unknownExtra: true,
        },
        'https://cdn.example/r-good/profiles/index.json': {
          entries: [
            {
              pilotId: 'guest_pilot',
              personaCode: 'C99',
              displayName: 'Guest',
              fullName: 'Guest Ace',
              profilePath: 'profiles/guest_pilot.json',
              storyAvailable: false,
              galleryPath: 'galleries/guest_pilot.json',
              availableGalleryImageCount: 1,
            },
          ],
        },
        'https://cdn.example/r-good/galleries/index.json': { entries: [] },
        'https://cdn.example/r-good/stories/index.json': { entries: [] },
        'https://cdn.example/r-good/profiles/guest_pilot.json': {
          displayName: 'Guest',
          fullName: 'Guest Ace',
          gender: 'F',
          role: 'Recon',
          personality: 'Calm',
          shortDescription: 'Test pilot without persona row',
          characterQuote: 'Steady.',
          specialties: ['Recon'],
          origin: 'Orbital 4',
          biography: { text: 'Bio text' },
          story: { available: false },
          unknownField: 123,
        },
        'https://cdn.example/r-good/galleries/guest_pilot.json': {
          images: [
            {
              assetId: 'img-2',
              order: 2,
              category: 'card',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/2.webp',
            },
            {
              assetId: 'img-1',
              order: 1,
              category: 'portrait',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/1.webp',
            },
          ],
        },
      };
      if (url in routes) return makeJsonResponse(routes[url]);
      return makeJsonResponse({}, false, 404);
    };

    const fresh = await loadLibrary(r1, goodFetch);
    expect(fresh.pilots).toHaveLength(1);
    expect(fresh.pilots[0].persona).toBeNull();
    expect(fresh.pilots[0].images.map((i) => i.assetId)).toEqual(['img-1', 'img-2']);
    expect(localStorage.getItem(PILOT_LIBRARY_SNAPSHOT_KEY)).toBeTruthy();

    clearPilotLibraryMemoryCache();

    const failingFetch: FetchLike = async () => makeJsonResponse({}, false, 500);
    const staleResult = await loadLibrary(r2, failingFetch);
    expect(staleResult.stale).toBe(true);
    expect(staleResult.error).toBeTruthy();
    expect(staleResult.pilots).toHaveLength(1);
    expect(staleResult.pilots[0].pilotId).toBe('guest_pilot');
  });

  it('5) every PILOT_PERSONAS row has 6 stats', () => {
    const entries = Object.entries(PILOT_PERSONAS);
    expect(entries).toHaveLength(12);
    for (const [, persona] of entries) {
      expect(persona.stats).toHaveLength(6);
      for (const s of persona.stats) {
        expect(typeof s).toBe('number');
        expect(s).toBeGreaterThan(0);
      }
      const role: PersonaRoleCategory = persona.role;
      expect(ROLE_CATEGORY_LABEL[role].vi).toBeTruthy();
      expect(ROLE_CATEGORY_LABEL[role].en).toBeTruthy();
      expect(ROLE_CATEGORY_COLOR[role]).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
});
