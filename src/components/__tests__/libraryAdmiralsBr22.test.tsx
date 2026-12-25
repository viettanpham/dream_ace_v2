// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEGENDARY_ADMIRALS,
  assignAdmiral,
  ensureStartingFleetAdmirals,
  recruitAdmiral,
} from '../../engine/admirals';
import { DEFAULT_FLEETS_CONFIG, createInitialPilotFleets } from '../../engine/fleets';
import {
  CHANNEL_URLS,
  clearPilotLibraryMemoryCache,
} from '../../engine/pilotLibrary';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';
import { LibraryView } from '../library/LibraryView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let restoreFetch: typeof globalThis.fetch | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeJsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installMinimalLibraryFetch() {
  const base = 'https://cdn.example/releases/r-br22';
  const routes: Record<string, unknown> = {
    [CHANNEL_URLS.stable.raw]: {
      schema: 'starfront-content-channel-v2',
      releaseTag: 'r-br22',
      releaseCommitSha: 'sha-br22',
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
    [`${base}/profiles/index.json`]: { entries: [] },
    [`${base}/galleries/index.json`]: { entries: [] },
    [`${base}/stories/index.json`]: { entries: [] },
  };
  restoreFetch = globalThis.fetch;
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const payload = routes[url];
    if (payload) return makeJsonResponse(payload);
    return makeJsonResponse({});
  }) as unknown as typeof fetch;
}

function makeAdmiralsTestPilot(): PilotAccount {
  const base = clonePilot(
    basePilotSnapshot ?? useGameStore.getState().pilot
  );
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const pilot: PilotAccount = {
    ...base,
    credits: 100_000,
    unlockedSectorIds: ['iron_citadel', 'debris_belt'],
    baseStates: {
      ...(base.baseStates ?? {}),
      iron_citadel: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      debris_belt: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
  };
  pilot.fleets = createInitialPilotFleets(
    pilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  // Name fleet 0 "VSS-Phoenix" explicitly for clarity in profile link test
  pilot.fleets.ally[0].name = 'VSS-Phoenix';
  const withStarters = ensureStartingFleetAdmirals(pilot, admin, () => 0.25);
  // Explicitly ensure A01 is on fleet[0] ("VSS-Phoenix")
  const assigned = assignAdmiral(
    withStarters,
    withStarters.fleets!.ally[0].id,
    'A01',
    admin.admirals
  );
  return assigned.pilot;
}

beforeEach(() => {
  window.localStorage.clear();
  clearPilotLibraryMemoryCache();
  installMinimalLibraryFetch();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'library',
    libraryWideView: false,
    libraryTarget: null,
    commandTabRequest: null,
    pilot: makeAdmiralsTestPilot(),
    adminConfig: cloneAdmin(baseAdminSnapshot),
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  if (restoreFetch) {
    globalThis.fetch = restoreFetch;
    restoreFetch = null;
  }
  if (basePilotSnapshot) {
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
});

describe('TASK BR-22 — Library tab "Đô đốc"', () => {
  it('(a) subtab count 20 and grid renders placeholders + Đô đốc tuyển excludes enemy recruits', () => {
    const admin = useGameStore.getState().adminConfig;
    let p = useGameStore.getState().pilot;
    p = recruitAdmiral(p, 'dot_kich', admin, { faction: 'ally', rng: () => 0.1 }).pilot;
    p = recruitAdmiral(p, 'dot_kich', admin, { faction: 'enemy', rng: () => 0.2 }).pilot;
    const allyRec = p.admirals!.recruits.find((r) => r.faction === 'ally')!;
    const enemyRec = p.admirals!.recruits.find((r) => r.faction === 'enemy')!;
    useGameStore.setState({ pilot: p });

    act(() => {
      root!.render(createElement(LibraryView));
    });

    const subtab = container!.querySelector(
      '[data-testid="library-subtab-admirals"]'
    ) as HTMLButtonElement | null;
    expect(subtab).not.toBeNull();
    expect(subtab?.textContent).toContain('Đô đốc (20)');

    act(() => {
      subtab!.click();
    });

    const gridCards = container!.querySelectorAll(
      '[data-testid^="admiral-card-A"]'
    );
    expect(gridCards.length).toBe(20);
    expect(
      container!.querySelectorAll(
        '[data-testid="admiral-legendary-grid"] [data-testid="roster-thumb-silhouette"]'
      ).length
    ).toBe(20);
    expect(
      container!.querySelectorAll('[data-testid="admiral-legendary-grid"] img')
        .length
    ).toBe(0);

    // Status on A01 card = VSS-Phoenix; check at least one free card shows Rảnh
    expect(
      container!.querySelector('[data-testid="admiral-card-status-A01"]')
        ?.textContent
    ).toBe('VSS-Phoenix');
    expect(container!.textContent).toContain('Rảnh');

    // Section Đô đốc tuyển: 20 classes, ally recruit shown, enemy recruit excluded
    const recruitClasses = container!.querySelectorAll(
      '[data-testid^="admiral-recruit-class-"]'
    );
    expect(recruitClasses.length).toBe(20);
    const recruitsSection = container!.querySelector(
      '[data-testid="admiral-recruits-section"]'
    );
    expect(recruitsSection?.textContent).toContain(allyRec.name);
    expect(recruitsSection?.textContent).not.toContain(enemyRec.name);
    expect(recruitsSection?.textContent).toContain('+4% Công');
  });

  it('(b) profile shows buffs and current fleet link to Bộ Tư lệnh', () => {
    act(() => {
      root!.render(createElement(LibraryView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="library-subtab-admirals"]'
        ) as HTMLButtonElement
      ).click();
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="admiral-card-A01"]'
        ) as HTMLButtonElement
      ).click();
    });

    const profile = container!.querySelector(
      '[data-testid="admiral-profile-panel"]'
    );
    expect(profile).not.toBeNull();
    expect(
      profile?.querySelector('[data-testid="admiral-profile-name"]')?.textContent
    ).toBe(LEGENDARY_ADMIRALS[0].name);
    expect(profile?.textContent).toContain('Nam · 38 tuổi');
    expect(profile?.textContent).toContain('Chuyên môn: Đột kích');
    const buffs = profile?.querySelector(
      '[data-testid="admiral-profile-buffs"]'
    );
    expect(buffs?.textContent).toContain('Hạm đội');
    expect(buffs?.textContent).toContain('+8% Công');
    expect(
      profile?.querySelector('[data-testid="admiral-profile-personality"]')
        ?.textContent
    ).toContain('Tấn công');
    expect(
      profile?.querySelector('[data-testid="admiral-profile-description"]')
        ?.textContent
    ).toContain('VSS');

    const fleetLink = profile?.querySelector(
      '[data-testid="admiral-profile-fleet-link"]'
    ) as HTMLButtonElement | null;
    expect(fleetLink?.textContent).toContain('VSS-Phoenix');

    act(() => {
      fleetLink!.click();
    });

    expect(useGameStore.getState().activeTab).toBe('command');
    expect(useGameStore.getState().commandTabRequest?.tab).toBe('fleet');
  });

  it('(c) [Hồ sơ] in Bộ Tư lệnh opens the Library on that admiral', () => {
    useGameStore.setState({ activeTab: 'command' });
    act(() => {
      root!.render(createElement(CommandView));
    });

    // Open Quân sự tab (Bộ Tư lệnh is first/open block) and expand Đô đốc section
    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-military"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="fleet-section-toggle-admirals"]'
        ) as HTMLButtonElement
      ).click();
    });

    const profileBtn = container!.querySelector(
      '[data-testid="admiral-profile-btn-A06"]'
    ) as HTMLButtonElement | null;
    expect(profileBtn).not.toBeNull();
    expect(profileBtn?.disabled).toBe(false);

    act(() => {
      profileBtn!.click();
    });

    expect(useGameStore.getState().activeTab).toBe('library');
    expect(useGameStore.getState().libraryTarget).toMatchObject({
      group: 'admiral',
      id: 'A06',
    });

    // Render LibraryView as HangarView would when activeTab === 'library'
    act(() => {
      root!.render(createElement(LibraryView));
    });

    const admiralsTabBtn = container!.querySelector(
      '[data-testid="library-subtab-admirals"]'
    );
    expect(admiralsTabBtn?.getAttribute('aria-current')).toBe('page');
    expect(
      container!.querySelector('[data-testid="admiral-profile-name"]')
        ?.textContent
    ).toBe('Scarlett Storm');
    expect(
      container!.querySelector('[data-testid="admiral-profile-buffs"]')
        ?.textContent
    ).toContain('Hạm đội');
  });
});
