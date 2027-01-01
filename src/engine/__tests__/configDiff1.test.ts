import { describe, expect, it } from 'vitest';
import type { AdminConfig } from '../../types/game';
import {
  buildPublishableSections,
  computeSectionDiffCounts,
  parseOnlineConfigSections,
  type OnlineConfigSections,
} from '../configCloud';
import { CONFIG_SECTION_IDS } from '../configLoader';
import {
  CURRENT_SAVE_VERSION,
  createDefaultAdminConfig,
  migrateSaveData,
  sanitizeAdminConfig,
} from '../migration';

/** The config an admin device holds after loading its save. */
function configFromSave(adminConfig = createDefaultAdminConfig()): AdminConfig {
  const save = JSON.parse(JSON.stringify({ adminConfig }));
  return migrateSaveData(save, CURRENT_SAVE_VERSION).adminConfig;
}

function publishedValues(sections: OnlineConfigSections): Record<string, unknown> {
  return Object.assign(
    {},
    ...CONFIG_SECTION_IDS.map((id) => JSON.parse(sections[id]).values)
  );
}

describe('CONFIG-DIFF-1 only changed settings are saved on the server', () => {
  it.each([
    ['a new game', createDefaultAdminConfig],
    ['a sanitized config', () => sanitizeAdminConfig(createDefaultAdminConfig())],
    ['a config without server values', () => parseOnlineConfigSections({}).config],
  ])('1) %s with nothing changed publishes nothing', (_name, make) => {
    expect(publishedValues(buildPublishableSections(make()))).toEqual({});
  });

  it('2) one changed number in a loaded save publishes that number, not the tables', () => {
    const cfg = { ...configFromSave(), maxLevel: 101 };
    const sections = buildPublishableSections(cfg);

    const { threat, ...rest } = publishedValues(sections);
    expect(rest).toEqual({ maxLevel: 101 });
    // Marker that loading a save sets; no game data
    expect(threat).toEqual({ templateAdded: true });
    expect(JSON.stringify(sections).length).toBeLessThan(1000);
  });

  it('3) what is saved loads back as the same config', () => {
    const cfg = { ...configFromSave(), maxLevel: 101, warehouseCapacity: 640 };
    const loaded = parseOnlineConfigSections(buildPublishableSections(cfg)).config;
    expect(loaded).toEqual(cfg);
    expect(computeSectionDiffCounts(cfg, loaded).totalChanges).toBe(0);
  });

  it('4) edited buildings and events are still published and loaded', () => {
    const cfg = structuredClone(configFromSave());
    cfg.baseLife!.buildings.catalog[0].maxLevel = 9;
    cfg.events![0].enabled = !cfg.events![0].enabled;

    const sections = buildPublishableSections(cfg);
    expect(Object.keys(publishedValues(sections)).sort()).toEqual([
      'baseLife',
      'events',
      'threat',
    ]);
    expect(parseOnlineConfigSections(sections).config).toEqual(cfg);
  });

  it('5) a server revision that holds the full tables is cleaned by the next save', () => {
    const sanitized = sanitizeAdminConfig(createDefaultAdminConfig());
    const file = (values: Record<string, unknown>) => JSON.stringify({ version: 1, values });
    const online = parseOnlineConfigSections({
      world: file({
        baseLife: { buildings: { catalog: sanitized.baseLife!.buildings.catalog } },
      }),
      events: file({ events: sanitized.events }),
    }).config;

    expect(
      publishedValues(buildPublishableSections({ ...online, maxLevel: 101 }))
    ).toEqual({ maxLevel: 101 });
  });

  it('6) fields the game fills in do not count as unsaved settings', () => {
    const raw = createDefaultAdminConfig();
    expect(computeSectionDiffCounts(raw, null).totalChanges).toBe(0);
    expect(
      computeSectionDiffCounts(raw, parseOnlineConfigSections({}).config).totalChanges
    ).toBe(0);
  });
});
