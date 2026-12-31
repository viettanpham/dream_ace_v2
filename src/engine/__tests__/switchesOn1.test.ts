import { describe, expect, it } from 'vitest';
import {
  cloneDefaultEvents,
  cloneGameEvent,
  SYS_EVENT_ENEMY_REINFORCE_ID,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_TEMPLATES,
  SYS_EVENT_WP_WEEK_ID,
} from '../../data/events';
import type {
  AdminConfig,
  BaseLifeSwitchesConfig,
  GameEvent,
  NationSwitchesConfig,
} from '../../types/game';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { sanitizeGameEvent, sanitizeGameEvents } from '../events';
import {
  applyDefaultSwitchesOn,
  cloneAdminConfig,
  cloneThreatConfig,
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  DEFAULT_THREAT_CONFIG,
  migrateSaveData,
  sanitizeThreatConfig,
} from '../migration';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../nationConfig';
import {
  cloneCrateShopConfig,
  DEFAULT_CRATE_SHOP_PRICE_FACTOR,
  sanitizeCrateShopConfig,
} from '../shop';
import {
  DEFAULT_AUTO_SUPPLIES_CONFIG,
  sanitizeAutoSuppliesConfig,
} from '../supplyAi';

describe('TASK SWITCHES-ON-1 — all feature switches default ON + one-time upgrade', () => {
  it('1) DEFAULT_* and ITEM 1-3 defaults are all true and undefined/{} sanitizers return ON', () => {
    expect(
      Object.values(DEFAULT_NATION_CONFIG.switches).every((v) => v === true)
    ).toBe(true);
    expect(
      Object.values(DEFAULT_BASE_LIFE_CONFIG.switches).every((v) => v === true)
    ).toBe(true);
    expect(DEFAULT_THREAT_CONFIG.enemyCountEnabled).toBe(true);
    expect(DEFAULT_THREAT_CONFIG.enemyGearEnabled).toBe(true);
    expect(DEFAULT_THREAT_CONFIG.alert.enabled).toBe(false);
    expect(DEFAULT_THREAT_CONFIG.alert.kinds.patrol).toBe(true);
    expect(DEFAULT_THREAT_CONFIG.alert.kinds.mission).toBe(true);
    expect(DEFAULT_THREAT_CONFIG.alert.kinds.event).toBe(true);
    expect(DEFAULT_CRATE_SHOP_PRICE_FACTOR.enabled).toBe(true);
    expect(DEFAULT_AUTO_SUPPLIES_CONFIG.enabled).toBe(true);
    expect(
      SYS_EVENT_TEMPLATES.filter(
        (ev) => ev.id !== SYS_EVENT_ENEMY_REINFORCE_ID
      ).every((ev) => ev.enabled === true)
    ).toBe(true);
    expect(
      SYS_EVENT_TEMPLATES.find((ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID)
        ?.enabled
    ).toBe(false);

    for (const input of [undefined, {}] as const) {
      expect(
        Object.values(sanitizeNationConfig(input).switches).every(
          (v) => v === true
        )
      ).toBe(true);
      expect(
        Object.values(sanitizeBaseLifeConfig(input).switches).every(
          (v) => v === true
        )
      ).toBe(true);
    }

    const th = sanitizeThreatConfig({});
    expect(th.enemyCountEnabled).toBe(true);
    expect(th.enemyGearEnabled).toBe(true);
    expect(th.alert.enabled).toBe(false);
    expect(th.alert.kinds.patrol).toBe(true);
    expect(th.alert.kinds.mission).toBe(true);
    expect(th.alert.kinds.event).toBe(true);
    expect(sanitizeCrateShopConfig({}).priceFactor?.enabled).toBe(true);
    expect(sanitizeAutoSuppliesConfig({}).enabled).toBe(true);
    expect(
      sanitizeGameEvent({ id: 'sys_missing_enabled', createdBy: 'sys' })?.enabled
    ).toBe(true);
    expect(createDefaultAdminConfig().switchesOnV1).toBe(true);
  });

  it('2) applyDefaultSwitchesOn turns saved all-false switches & disabled sys events ON once, leaves mods events alone, and sets switchesOnV1', () => {
    const baseAdmin = createDefaultAdminConfig();
    const allFalseNation = Object.fromEntries(
      Object.keys(DEFAULT_NATION_CONFIG.switches).map((k) => [k, false])
    ) as unknown as NationSwitchesConfig;
    const allFalseBaseLife = Object.fromEntries(
      Object.keys(DEFAULT_BASE_LIFE_CONFIG.switches).map((k) => [k, false])
    ) as unknown as BaseLifeSwitchesConfig;
    const modEventOff: GameEvent = {
      id: 'mod_owner_off',
      nameVi: 'Sự kiện chủ game tắt',
      nameEn: 'Owner Off Event',
      descriptionVi: '',
      iconId: 'EV01',
      enabled: false,
      modifiers: [{ target: 'exp', percent: 25, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 10,
    };
    const oldAdmin: AdminConfig & { autoSupplies?: typeof DEFAULT_AUTO_SUPPLIES_CONFIG } = {
      ...baseAdmin,
      switchesOnV1: false,
      nation: { ...DEFAULT_NATION_CONFIG, switches: allFalseNation },
      baseLife: { ...DEFAULT_BASE_LIFE_CONFIG, switches: allFalseBaseLife },
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: false,
          kinds: {
            assault: true,
            defend: true,
            patrol: false,
            mission: false,
            event: false,
            raid: false,
          },
        },
      },
      crateShop: {
        ...baseAdmin.crateShop!,
        priceFactor: { enabled: false, creditPct: 140 },
      },
      autoSupplies: { ...DEFAULT_AUTO_SUPPLIES_CONFIG, enabled: false },
      events: [
        ...cloneDefaultEvents().map((ev) => ({ ...ev, enabled: false })),
        modEventOff,
      ],
    };

    const upgraded = applyDefaultSwitchesOn(oldAdmin) as AdminConfig & {
      autoSupplies?: typeof DEFAULT_AUTO_SUPPLIES_CONFIG;
    };
    expect(upgraded.switchesOnV1).toBe(true);
    expect(
      Object.values(upgraded.nation!.switches).every((v) => v === true)
    ).toBe(true);
    expect(
      Object.values(upgraded.baseLife!.switches).every((v) => v === true)
    ).toBe(true);
    expect(upgraded.threat!.enemyCountEnabled).toBe(true);
    expect(upgraded.threat!.enemyGearEnabled).toBe(true);
    expect(upgraded.threat!.alert.enabled).toBe(false);
    expect(upgraded.threat!.alert.kinds.patrol).toBe(true);
    expect(upgraded.threat!.alert.kinds.mission).toBe(true);
    expect(upgraded.threat!.alert.kinds.event).toBe(true);
    expect(upgraded.crateShop!.priceFactor).toEqual({
      enabled: true,
      creditPct: 140,
    });
    expect(upgraded.autoSupplies!.enabled).toBe(true);
    expect(
      upgraded.events!.find((e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID)?.enabled
    ).toBe(true);
    expect(
      upgraded.events!.find((e) => e.id === SYS_EVENT_WP_WEEK_ID)?.enabled
    ).toBe(true);
    expect(
      upgraded.events!.find((e) => e.id === SYS_EVENT_ENEMY_REINFORCE_ID)?.enabled
    ).toBe(false);
    expect(upgraded.events!.find((e) => e.id === 'mod_owner_off')?.enabled).toBe(
      false
    );

    // Turning a switch & sys event OFF afterwards persists across re-runs (idempotent)
    const userChoice: AdminConfig = {
      ...upgraded,
      nation: {
        ...upgraded.nation!,
        switches: { ...upgraded.nation!.switches, hr: false },
      },
      events: upgraded.events!.map((e) =>
        e.id === SYS_EVENT_WP_WEEK_ID ? { ...e, enabled: false } : e
      ),
    };
    const afterReRun = applyDefaultSwitchesOn(userChoice);
    expect(afterReRun.nation!.switches.hr).toBe(false);
    expect(
      afterReRun.events!.find((e) => e.id === SYS_EVENT_WP_WEEK_ID)?.enabled
    ).toBe(false);
  });

  it('3) after switchesOnV1 is true, explicit false values survive sanitize + clone + migration', () => {
    const fresh = createFreshCampaignState('PersistOff', 'striker');
    const customAdmin = cloneAdminConfig({
      ...fresh.adminConfig,
      switchesOnV1: true,
      nation: cloneNationConfig({
        ...DEFAULT_NATION_CONFIG,
        switches: { ...DEFAULT_NATION_CONFIG.switches, managers: false },
      }),
      baseLife: cloneBaseLifeConfig({
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, traits: false },
      }),
      threat: cloneThreatConfig({
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: false,
          kinds: { ...DEFAULT_THREAT_CONFIG.alert.kinds, patrol: false },
        },
      }),
      crateShop: cloneCrateShopConfig({
        ...fresh.adminConfig.crateShop!,
        priceFactor: { enabled: false, creditPct: 120 },
      }),
      events: cloneDefaultEvents().map((ev) =>
        ev.id === SYS_EVENT_WP_WEEK_ID ? cloneGameEvent({ ...ev, enabled: false }) : ev
      ),
    });

    expect(
      cloneNationConfig(sanitizeNationConfig(customAdmin.nation)).switches
        .managers
    ).toBe(false);
    expect(
      cloneBaseLifeConfig(sanitizeBaseLifeConfig(customAdmin.baseLife)).switches
        .traits
    ).toBe(false);
    expect(
      cloneThreatConfig(sanitizeThreatConfig(customAdmin.threat))
        .enemyCountEnabled
    ).toBe(false);
    expect(
      cloneCrateShopConfig(sanitizeCrateShopConfig(customAdmin.crateShop))
        .priceFactor?.enabled
    ).toBe(false);
    expect(sanitizeAutoSuppliesConfig({ enabled: false }).enabled).toBe(false);
    expect(
      sanitizeGameEvents(customAdmin.events)
        .find((e) => e.id === SYS_EVENT_WP_WEEK_ID)
        ?.enabled
    ).toBe(false);

    const migrated = migrateSaveData(
      { ...fresh, adminConfig: customAdmin },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.adminConfig.switchesOnV1).toBe(true);
    expect(migrated.adminConfig.nation?.switches.managers).toBe(false);
    expect(migrated.adminConfig.baseLife?.switches.traits).toBe(false);
    expect(migrated.adminConfig.threat?.enemyCountEnabled).toBe(false);
    expect(migrated.adminConfig.threat?.alert.enabled).toBe(false);
    expect(migrated.adminConfig.threat?.alert.kinds.patrol).toBe(false);
    expect(migrated.adminConfig.crateShop?.priceFactor?.enabled).toBe(false);
    expect(
      migrated.adminConfig.events?.find((e) => e.id === SYS_EVENT_WP_WEEK_ID)
        ?.enabled
    ).toBe(false);
  });
});
