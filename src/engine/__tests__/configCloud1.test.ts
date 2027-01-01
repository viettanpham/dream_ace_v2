// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CONFIG_CLOUD_FORMAT_VERSION,
  CONFIG_CLOUD_MAX_BYTES,
  InMemoryConfigCloudAdapter,
  NON_PUBLISHABLE_KEYS,
  buildPublishableSections,
  parseOnlineConfigSections,
  publishOnlineConfigFromAdmin,
  publishOnlineConfigSections,
  setDefaultConfigCloudAdapterForTests,
} from '../configCloud';
import { CONFIG_CLOUD_ENABLED } from '../configLoader';
import { CURRENT_SAVE_VERSION, createDefaultAdminConfig } from '../migration';
import {
  canAccessAdminCp,
  isAdminUser,
  setAdminAuthOverridesForTests,
  setPublicBuildOverrideForTests,
} from '../../lib/firebase';
import {
  ONLINE_CONFIG_CACHE_STORAGE_KEY,
  readCachedOnlineConfigDoc,
  useCloudConfigStore,
} from '../../store/useCloudConfigStore';
import {
  ADMIN_UNLOCK_STORAGE_KEY,
  useGameStore,
} from '../../store/useGameStore';

describe('CLOUD-1 online config', () => {
  let adapter: InMemoryConfigCloudAdapter;

  beforeEach(() => {
    window.localStorage.clear();
    adapter = new InMemoryConfigCloudAdapter();
    setDefaultConfigCloudAdapterForTests(adapter);
    setPublicBuildOverrideForTests(null);
    setAdminAuthOverridesForTests(null);
    useCloudConfigStore.getState().resetForTests();
    useGameStore.setState({
      screen: 'HANGAR',
      battle: null,
      worldCatchUp: null,
      adminPanelOpen: false,
      adminUnlocked: false,
      adminConfig: createDefaultAdminConfig(),
    });
  });

  afterEach(() => {
    setDefaultConfigCloudAdapterForTests(null);
    setPublicBuildOverrideForTests(null);
    setAdminAuthOverridesForTests(null);
    useCloudConfigStore.getState().resetForTests();
  });

  it('1) publish writes gameConfig/live and gameConfigHistory/{rev} with rev + 1', async () => {
    expect(CONFIG_CLOUD_ENABLED).toBe(true);
    const cfg1 = createDefaultAdminConfig();
    cfg1.rewardMultiplier = 2.5;

    const r1 = await publishOnlineConfigFromAdmin(cfg1, 0, 'first release', adapter);
    expect(r1.ok).toBe(true);
    expect(r1.doc?.rev).toBe(1);
    expect(r1.doc?.formatVersion).toBe(CONFIG_CLOUD_FORMAT_VERSION);
    expect(r1.doc?.note).toBe('first release');
    expect(adapter.live?.rev).toBe(1);
    expect(adapter.history.get(1)?.note).toBe('first release');

    const cfg2 = createDefaultAdminConfig();
    cfg2.rewardMultiplier = 3.25;
    const r2 = await publishOnlineConfigFromAdmin(cfg2, 1, 'second release', adapter);
    expect(r2.ok).toBe(true);
    expect(r2.doc?.rev).toBe(2);
    expect(adapter.live?.rev).toBe(2);
    expect(adapter.history.get(2)?.rev).toBe(2);
    expect(adapter.history.size).toBe(2);
  });

  it('2) publish with an old rev is refused with conflict and does not overwrite live', async () => {
    const cfg1 = createDefaultAdminConfig();
    cfg1.rewardMultiplier = 2;
    await publishOnlineConfigFromAdmin(cfg1, 0, 'v1', adapter);

    const cfg2 = createDefaultAdminConfig();
    cfg2.rewardMultiplier = 4;
    await publishOnlineConfigFromAdmin(cfg2, 1, 'v2', adapter);

    const staleCfg = createDefaultAdminConfig();
    staleCfg.rewardMultiplier = 9;
    const staleRes = await publishOnlineConfigFromAdmin(staleCfg, 1, 'stale', adapter);

    expect(staleRes.ok).toBe(false);
    expect(staleRes.errorCode).toBe('conflict');
    expect(staleRes.actualRev).toBe(2);
    expect(adapter.live?.rev).toBe(2);
    expect(adapter.live?.note).toBe('v2');
  });

  it('3) NON_PUBLISHABLE_KEYS never leave the device on publish and are ignored on load', async () => {
    const cfg = createDefaultAdminConfig();
    cfg.godMode = true;
    cfg.oneHitKills = true;
    cfg.alwaysWin = true;
    cfg.forceBoss = true;
    cfg.battleSizeOverride = 8;
    cfg.battleLevelOffsetOverride = 5;
    cfg.ignoreFrontline = true;
    cfg.showRawI18nKeys = true;
    cfg.rewardMultiplier = 1.75;

    const sections = buildPublishableSections(cfg);
    const battleObj = JSON.parse(sections.battle) as { values: Record<string, unknown> };
    const uiObj = JSON.parse(sections.ui) as { values: Record<string, unknown> };
    for (const key of NON_PUBLISHABLE_KEYS) {
      expect(battleObj.values).not.toHaveProperty(key);
      expect(uiObj.values).not.toHaveProperty(key);
    }

    // Even if a malicious/hand-edited cloud doc contains cheat keys, load strips them
    const tamperedSections = {
      ...sections,
      battle: JSON.stringify({
        version: 1,
        values: {
          godMode: true,
          oneHitKills: true,
          alwaysWin: true,
          forceBoss: true,
          battleSizeOverride: 12,
          battleLevelOffsetOverride: 7,
          ignoreFrontline: true,
          maxUnitsPerSide: 14,
        },
      }),
      ui: JSON.stringify({
        version: 1,
        values: {
          showRawI18nKeys: true,
          noticeDurationSec: 8,
        },
      }),
    };

    const parsed = parseOnlineConfigSections(tamperedSections);
    expect(parsed.config.godMode).toBe(false);
    expect(parsed.config.oneHitKills).toBe(false);
    expect(parsed.config.alwaysWin).toBe(false);
    expect(parsed.config.forceBoss).toBe(false);
    expect(parsed.config.battleSizeOverride).toBeNull();
    expect(parsed.config.battleLevelOffsetOverride).toBeNull();
    expect(parsed.config.ignoreFrontline).toBe(false);
    expect(parsed.config.showRawI18nKeys).toBe(false);
    // Legitimate publishable keys still apply
    expect(parsed.config.maxUnitsPerSide).toBe(14);
    expect(parsed.config.noticeDurationSec).toBe(8);
    expect(parsed.config.rewardMultiplier).toBe(1.75);
  });

  it('4) load merges online diffs over code defaults cleanly', async () => {
    const defaults = createDefaultAdminConfig();
    const cfg = createDefaultAdminConfig();
    cfg.rewardMultiplier = 2.2;
    cfg.warehouseCapacity = 750;
    await publishOnlineConfigFromAdmin(cfg, 0, 'balance pass', adapter);

    await useCloudConfigStore.getState().bootstrapOnlineConfig(adapter);

    const applied = useGameStore.getState().adminConfig;
    expect(applied.rewardMultiplier).toBe(2.2);
    expect(applied.warehouseCapacity).toBe(750);
    // Untouched fields stay at code defaults
    expect(applied.shopMinStock).toBe(defaults.shopMinStock);
    expect(readCachedOnlineConfigDoc()?.rev).toBe(1);
    expect(window.localStorage.getItem(ONLINE_CONFIG_CACHE_STORAGE_KEY)).toBeTruthy();
  });

  it('5) one broken section falls back alone to defaults while valid sections apply', () => {
    const defaults = createDefaultAdminConfig();
    const cfg = createDefaultAdminConfig();
    cfg.rewardMultiplier = 3.5;
    cfg.warehouseCapacity = 640;
    const sections = buildPublishableSections(cfg);

    // Corrupt only the rewards section JSON
    const brokenSections = {
      ...sections,
      rewards: '{ invalid json !!!',
    };

    const parsed = parseOnlineConfigSections(brokenSections);
    const rewardsRow = parsed.report.find((r) => r.section === 'rewards');
    const econRow = parsed.report.find((r) => r.section === 'economy');

    expect(rewardsRow?.ok).toBe(false);
    expect(econRow?.ok).toBe(true);
    expect(parsed.config.rewardMultiplier).toBe(defaults.rewardMultiplier);
    expect(parsed.config.warehouseCapacity).toBe(640);
  });

  it('6) offline and "no document" behave identically to today without breaking local config', async () => {
    const localCfg = createDefaultAdminConfig();
    localCfg.rewardMultiplier = 1.9;
    useGameStore.setState({ adminConfig: localCfg });

    // Case A: no document in Firestore
    await useCloudConfigStore.getState().bootstrapOnlineConfig(adapter);
    expect(useCloudConfigStore.getState().onlineDoc).toBeNull();
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(1.9);

    // Case B: offline adapter
    adapter.offline = true;
    await useCloudConfigStore.getState().refreshOnlineConfig(adapter, 200);
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(1.9);
  });

  it('7) normal player adminConfig ignores the config inside a loaded save when online config exists', async () => {
    const onlineCfg = createDefaultAdminConfig();
    onlineCfg.rewardMultiplier = 2.75;
    await publishOnlineConfigFromAdmin(onlineCfg, 0, 'live', adapter);
    await useCloudConfigStore.getState().bootstrapOnlineConfig(adapter);
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(2.75);

    // Player imports a save file containing a different adminConfig
    const saveSnapshot = useGameStore.getState().exportSaveStateSnapshot();
    const tamperedSave = {
      ...saveSnapshot,
      adminConfig: {
        ...saveSnapshot.adminConfig,
        rewardMultiplier: 99,
      },
    };

    const res = useGameStore
      .getState()
      .importSaveFromEnvelope(tamperedSave, CURRENT_SAVE_VERSION);
    expect(res.ok).toBe(true);
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(2.75);
  });

  it('8) admin local draft is never overwritten without explicit confirm', async () => {
    setAdminAuthOverridesForTests({
      currentUser: { uid: 'admin-uid-1', isAnonymous: false },
      isAdmin: true,
      signInWithGoogle: async () => ({
        ok: true,
        user: { uid: 'admin-uid-1', isAnonymous: false },
        isAdmin: true,
      }),
    });

    // Admin has a local draft
    const draftCfg = createDefaultAdminConfig();
    draftCfg.rewardMultiplier = 4.5;
    useGameStore.setState({ adminConfig: draftCfg });

    const signInRes = await useCloudConfigStore.getState().signInAdmin();
    expect(signInRes.ok).toBe(true);
    expect(signInRes.isAdmin).toBe(true);
    expect(useCloudConfigStore.getState().deviceMode).toBe('draft');

    // A newer online config arrives
    const remoteCfg = createDefaultAdminConfig();
    remoteCfg.rewardMultiplier = 1.6;
    await publishOnlineConfigFromAdmin(remoteCfg, 0, 'remote v1', adapter);
    await useCloudConfigStore.getState().refreshOnlineConfig(adapter);

    // Draft must remain untouched
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(4.5);

    // Calling pull without explicit confirm is refused
    const unconfirmed = useCloudConfigStore.getState().pullOnlineToDraft();
    expect(unconfirmed.ok).toBe(false);
    expect(unconfirmed.reason).toBe('confirm_required');
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(4.5);

    // Calling pull WITH explicit confirm updates draft
    const confirmed = useCloudConfigStore
      .getState()
      .pullOnlineToDraft({ confirmed: true });
    expect(confirmed.ok).toBe(true);
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(1.6);
  });

  it('9) fetched update is not applied during a battle, and applies automatically after battle ends', async () => {
    const remoteCfg = createDefaultAdminConfig();
    remoteCfg.rewardMultiplier = 3.1;
    await publishOnlineConfigFromAdmin(remoteCfg, 0, 'live during battle', adapter);

    // Put player in an active battle
    useGameStore.setState({
      screen: 'BATTLE',
      battle: { summary: null } as unknown as NonNullable<
        ReturnType<typeof useGameStore.getState>['battle']
      >,
    });

    await useCloudConfigStore.getState().refreshOnlineConfig(adapter);
    expect(useCloudConfigStore.getState().pendingApplyDoc?.rev).toBe(1);
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(
      createDefaultAdminConfig().rewardMultiplier
    );

    // End battle -> subscriber automatically flushes pending online config
    useGameStore.setState({ screen: 'HANGAR', battle: null });
    expect(useCloudConfigStore.getState().pendingApplyDoc).toBeNull();
    expect(useGameStore.getState().adminConfig.rewardMultiplier).toBe(3.1);
  });

  it('10) roll back republishes a historical version as a new rev', async () => {
    const v1Cfg = createDefaultAdminConfig();
    v1Cfg.rewardMultiplier = 1.5;
    await publishOnlineConfigFromAdmin(v1Cfg, 0, 'v1', adapter);

    const v2Cfg = createDefaultAdminConfig();
    v2Cfg.rewardMultiplier = 5.0;
    await publishOnlineConfigFromAdmin(v2Cfg, 1, 'v2 bad', adapter);

    await useCloudConfigStore.getState().refreshOnlineConfig(adapter);
    expect(useCloudConfigStore.getState().onlineDoc?.rev).toBe(2);

    const v1History = adapter.history.get(1)!;
    const rbRes = await useCloudConfigStore
      .getState()
      .rollbackToRevision(v1History, undefined, adapter);

    expect(rbRes.ok).toBe(true);
    expect(rbRes.doc?.rev).toBe(3);
    expect(adapter.live?.rev).toBe(3);
    expect(adapter.history.get(3)?.rev).toBe(3);
    expect(parseOnlineConfigSections(adapter.live!.sections).config.rewardMultiplier).toBe(
      1.5
    );
  });

  it('11) public build blocks Admin CP for non-admins and allows verified admins', async () => {
    setPublicBuildOverrideForTests(true);
    window.localStorage.setItem(ADMIN_UNLOCK_STORAGE_KEY, '1');

    // Non-admin cannot open Admin CP via unlock, setAdminPanelOpen, or toggleAdminPanel
    expect(canAccessAdminCp()).toBe(false);
    useGameStore.getState().unlockAdminMode(true);
    expect(useGameStore.getState().adminPanelOpen).toBe(false);
    useGameStore.getState().setAdminPanelOpen(true);
    expect(useGameStore.getState().adminPanelOpen).toBe(false);
    useGameStore.getState().toggleAdminPanel();
    expect(useGameStore.getState().adminPanelOpen).toBe(false);

    // Verified admin (with cached isAdminUser check) CAN open Admin CP
    let checkCalls = 0;
    setAdminAuthOverridesForTests({
      currentUser: { uid: 'verified-admin-uid', isAnonymous: false },
      isAdmin: () => {
        checkCalls += 1;
        return true;
      },
    });
    expect(await isAdminUser()).toBe(true);
    expect(await isAdminUser()).toBe(true);
    expect(checkCalls).toBe(1); // session cached
    expect(canAccessAdminCp()).toBe(true);

    useGameStore.getState().unlockAdminMode(true);
    expect(useGameStore.getState().adminPanelOpen).toBe(true);
  });

  it('12) total payload size over 900 KB is refused with exact byte size info', async () => {
    const baseSections = buildPublishableSections(createDefaultAdminConfig());
    const hugeSections = {
      ...baseSections,
      ui: JSON.stringify({
        version: 1,
        values: {
          oversizedBlob: 'x'.repeat(CONFIG_CLOUD_MAX_BYTES + 2048),
        },
      }),
    };

    const res = await publishOnlineConfigSections(hugeSections, 0, 'too big', adapter);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('too_large');
    expect((res.byteSize ?? 0) > CONFIG_CLOUD_MAX_BYTES).toBe(true);
    expect(res.maxBytes).toBe(CONFIG_CLOUD_MAX_BYTES);
    expect(adapter.live).toBeNull();
  });
});
