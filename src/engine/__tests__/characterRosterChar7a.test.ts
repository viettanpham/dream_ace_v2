// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  DOMAIN_COLOR,
  DOMAIN_LABEL,
  ENEMY_ACCENT,
  GROUP_LABEL,
  ROSTER,
  getMirror,
  getRosterById,
  getRosterGroup,
} from '../../data/characterRoster';
import {
  clearPilotLibraryMemoryCache,
  imageUrl,
  loadLibrary,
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

describe('CHAR-7a — characterRoster & loadLibrary roster[]', () => {
  it('1) ROSTER has 44 characters (20/4/20) and every manager has 5 stats and buffs', () => {
    expect(ROSTER.characters).toHaveLength(44);
    expect(ROSTER.statOrder).toHaveLength(5);

    const vssManagers = getRosterGroup('vss_manager');
    const enemyLeaders = getRosterGroup('enemy_leader');
    const enemyManagers = getRosterGroup('enemy_manager');

    expect(vssManagers).toHaveLength(20);
    expect(enemyLeaders).toHaveLength(4);
    expect(enemyManagers).toHaveLength(20);

    for (const manager of [...vssManagers, ...enemyManagers]) {
      if (manager.group === 'enemy_leader') continue;
      expect(manager.stats).toHaveLength(5);
      // Note: m05-dahlia and m13-elise have 3 elements in the unchanged source JSON
      expect(manager.buffs.length).toBeGreaterThanOrEqual(2);
      expect(DOMAIN_LABEL[manager.domain].vi).toBeTruthy();
      expect(DOMAIN_LABEL[manager.domain].en).toBeTruthy();
      expect(DOMAIN_COLOR[manager.domain]).toMatch(/^#[0-9A-F]{6}$/i);
    }

    expect(GROUP_LABEL.vss_manager).toBe('Trưởng căn cứ VSS');
    expect(GROUP_LABEL.enemy_leader).toBe('Lãnh đạo phe địch');
    expect(GROUP_LABEL.enemy_manager).toBe('Trưởng căn cứ phe địch');
    expect(ENEMY_ACCENT).toBe('#DC2626');
  });

  it('2) every enemy manager mirrorOf exists and getMirror resolves both ways', () => {
    const enemyManagers = getRosterGroup('enemy_manager');
    expect(enemyManagers).toHaveLength(20);

    for (const enemy of enemyManagers) {
      if (enemy.group !== 'enemy_manager') continue;
      const vss = getRosterById(enemy.mirrorOf);
      expect(vss).toBeDefined();
      expect(vss?.group).toBe('vss_manager');
      expect(getMirror(enemy.id)?.id).toBe(enemy.mirrorOf);
      expect(getMirror(enemy.mirrorOf)?.id).toBe(enemy.id);
    }

    expect(getMirror('l1-varnus')).toBeUndefined();
    expect(getMirror('does-not-exist')).toBeUndefined();
  });

  it('3) roster character with gallery gets sorted images (VERIFIED-only imageUrl), without gets [] and no error', async () => {
    const release = makeRelease('r-roster-1', 'https://cdn.example/r-roster-1');
    const fetchMock: FetchLike = async (url) => {
      const routes: Record<string, unknown> = {
        'https://cdn.example/r-roster-1/manifest.json': {
          entries: {
            profiles: 'profiles/index.json',
            galleries: 'galleries/index.json',
            stories: 'stories/index.json',
          },
        },
        'https://cdn.example/r-roster-1/profiles/index.json': { entries: [] },
        'https://cdn.example/r-roster-1/galleries/index.json': {
          entries: [
            { id: 'm02-isolde', galleryPath: 'galleries/m02-isolde.json' },
            { id: 'm03-bruno', galleryPath: 'galleries/m03-bruno.json' },
          ],
        },
        'https://cdn.example/r-roster-1/stories/index.json': { entries: [] },
        'https://cdn.example/r-roster-1/galleries/m02-isolde.json': {
          images: [
            {
              assetId: 'iso-2',
              order: 2,
              category: 'card',
              width: 800,
              height: 1000,
              cdnStatus: 'PENDING',
              cdnPath: 'images/m02-isolde/02.webp',
            },
            {
              assetId: 'iso-1',
              order: 1,
              category: 'portrait',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/m02-isolde/01.webp',
            },
          ],
        },
      };
      if (url in routes) return makeJsonResponse(routes[url]);
      return makeJsonResponse({}, false, 404);
    };

    const library = await loadLibrary(release, fetchMock);
    expect(library.roster).toHaveLength(44);

    const isolde = library.roster.find((r) => r.id === 'm02-isolde');
    expect(isolde).toBeDefined();
    expect(isolde?.images.map((i) => i.assetId)).toEqual(['iso-1', 'iso-2']);
    expect(isolde?.availableGalleryImageCount).toBe(1);
    expect(imageUrl(release, isolde?.images[0])).toBe(
      'https://cdn.example/r-roster-1/images/m02-isolde/01.webp',
    );
    expect(imageUrl(release, isolde?.images[1])).toBeNull();

    const bruno = library.roster.find((r) => r.id === 'm03-bruno');
    expect(bruno?.images).toEqual([]);
    const varnus = library.roster.find((r) => r.id === 'l1-varnus');
    expect(varnus?.images).toEqual([]);
    expect(library.counts.rosterImages).toBe(2);
  });

  it('4) pilot list and pilot counts remain unchanged alongside roster[]', async () => {
    const release = makeRelease('r-roster-2', 'https://cdn.example/r-roster-2');
    const fetchMock: FetchLike = async (url) => {
      const routes: Record<string, unknown> = {
        'https://cdn.example/r-roster-2/manifest.json': {
          entries: {
            profiles: 'profiles/index.json',
            galleries: 'galleries/index.json',
            stories: 'stories/index.json',
          },
        },
        'https://cdn.example/r-roster-2/profiles/index.json': {
          entries: [
            {
              pilotId: 'alviss',
              personaCode: 'C01',
              displayName: 'Alviss',
              fullName: 'Alviss Lind',
              profilePath: 'profiles/alviss.json',
              storyAvailable: false,
              galleryPath: 'galleries/alviss.json',
              availableGalleryImageCount: 1,
            },
          ],
        },
        'https://cdn.example/r-roster-2/galleries/index.json': {
          entries: [
            { pilotId: 'alviss', galleryPath: 'galleries/alviss.json' },
            { id: 'm02-isolde', path: 'galleries/m02-isolde.json' },
          ],
        },
        'https://cdn.example/r-roster-2/stories/index.json': { entries: [] },
        'https://cdn.example/r-roster-2/profiles/alviss.json': {
          displayName: 'Alviss',
          fullName: 'Alviss Lind',
          gender: 'M',
          role: 'Interceptor',
          personality: 'Brave',
          shortDescription: 'Ace pilot',
          characterQuote: 'Fly high.',
          specialties: ['Speed'],
          origin: 'Sol',
          biography: { text: 'Bio' },
          story: { available: false },
        },
        'https://cdn.example/r-roster-2/galleries/alviss.json': {
          images: [
            {
              assetId: 'alv-1',
              order: 1,
              category: 'portrait',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/alviss/01.webp',
            },
          ],
        },
        'https://cdn.example/r-roster-2/galleries/m02-isolde.json': {
          images: [
            {
              assetId: 'iso-1',
              order: 1,
              category: 'portrait',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/m02-isolde/01.webp',
            },
            {
              assetId: 'iso-2',
              order: 2,
              category: 'card',
              width: 800,
              height: 1000,
              cdnStatus: 'VERIFIED',
              cdnPath: 'images/m02-isolde/02.webp',
            },
          ],
        },
      };
      if (url in routes) return makeJsonResponse(routes[url]);
      return makeJsonResponse({}, false, 404);
    };

    const library = await loadLibrary(release, fetchMock);
    expect(library.pilots).toHaveLength(1);
    expect(library.pilots[0].pilotId).toBe('alviss');
    expect(library.pilots[0].images.map((i) => i.assetId)).toEqual(['alv-1']);
    expect(library.counts.pilots).toBe(1);
    expect(library.counts.images).toBe(1);
    expect(library.counts.rosterImages).toBe(2);
    expect(library.roster).toHaveLength(44);
  });
});
