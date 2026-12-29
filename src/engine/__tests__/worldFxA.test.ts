import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { refreshBaseEffects, sumEffectRows } from '../baseEffects';
import { initBaseLife } from '../baseLife';
import { getEnemyIntelLevel } from '../enemyFaction';
import { neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import {
  DEFAULT_WORLD_FX_CONFIG,
  DEFAULT_WORLD_FX_ROWS,
  getAllActiveWorldFxViews,
  getAreaEffectsAt,
  spawnWorldFxOp,
  tickWorldFxForDay,
} from '../worldFx';
import {
  DEFAULT_STORYTELLER_CONFIG,
  getWorldOpBattleMods,
} from '../worldOps';
import type { AdminConfig, PilotAccount } from '../../types/game';

function makePilotWithDay(day = 10): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const fresh = createFreshCampaignState('Test Commander');
  const adminConfig = createDefaultAdminConfig();
  const basePilot = initBaseLife(fresh.pilot);
  const pilot: PilotAccount = {
    ...basePilot,
    worldClock: {
      ...basePilot.worldClock,
      worldDay: day,
    },
  };
  return { pilot, adminConfig };
}

describe('TASK FX-CV-FREE-ALL PART A — World Area Effects (Hiện tượng vũ trụ)', () => {
  it('1) spawns by weight on an area (center + neighbours within radiusHops) with world_fx/world and emits start news', () => {
    const { pilot, adminConfig } = makePilotWithDay(12);
    // Keep only bao_ion (weight 0) and gio_mat_troi (weight 100) so weight selection is deterministic
    const customFx = {
      ...DEFAULT_WORLD_FX_CONFIG,
      enabled: true,
      chancePctPerDay: 100,
      maxActive: 0,
      rows: DEFAULT_WORLD_FX_ROWS.map((r) => ({
        ...r,
        weight: r.id === 'gio_mat_troi' ? 100 : 0,
      })),
    };
    const cfg: AdminConfig = { ...adminConfig, worldFx: customFx };

    // Verify bao_ion is NOT in faction storyteller ops
    expect(
      DEFAULT_STORYTELLER_CONFIG.ops.some((o) => o.id === 'bao_ion')
    ).toBe(false);

    const res = tickWorldFxForDay(pilot, 12, cfg, () => 0.1);
    expect(res.spawned.length).toBe(1);
    const op = res.spawned[0];
    expect(op.kind).toBe('world_fx');
    expect(op.faction).toBe('world');
    expect(op.fxId).toBe('gio_mat_troi');

    const expectedArea = new Set([op.targetId, ...neighbours(op.targetId)]);
    expect(new Set(op.areaIds)).toEqual(expectedArea);
    expect(res.news.some((n) => n.kind === 'world_fx' && n.params?.phase === 'start')).toBe(
      true
    );

    const views = getAreaEffectsAt(res.pilot, op.targetId, cfg, 'vi');
    expect(views.length).toBe(1);
    expect(views[0].name).toBe('Gió mặt trời');
    expect(views[0].summaryLine).toContain('hồi SP +30%');
    expect(views[0].summaryLine).toContain('hồi khiên +20%');
    expect(getAllActiveWorldFxViews(res.pilot, cfg, 'vi').length).toBe(1);
  });

  it('2) applies identical battle mods to BOTH ally and enemy (bao_ion, tinh_van, trong_luc, mua_thien_thach_vt)', () => {
    const { pilot, adminConfig } = makePilotWithDay(20);
    const centerId = getMapNodes()[0].id;
    const baoIonRow = DEFAULT_WORLD_FX_ROWS.find((r) => r.id === 'bao_ion')!;
    const trongLucRow = DEFAULT_WORLD_FX_ROWS.find((r) => r.id === 'trong_luc')!;
    const tinhVanRow = DEFAULT_WORLD_FX_ROWS.find((r) => r.id === 'tinh_van')!;

    let cur = spawnWorldFxOp(pilot, baoIonRow, centerId, 20, adminConfig.worldFx).pilot;
    cur = spawnWorldFxOp(cur, trongLucRow, centerId, 20, adminConfig.worldFx).pilot;
    cur = spawnWorldFxOp(cur, tinhVanRow, centerId, 20, adminConfig.worldFx).pilot;

    const battleMods = getWorldOpBattleMods(cur, centerId);
    expect(battleMods.ally.shieldPct).toBe(-20);
    expect(battleMods.enemy.shieldPct).toBe(-20);
    expect(battleMods.ally.spRegenPct).toBe(-20);
    expect(battleMods.enemy.spRegenPct).toBe(-20);
    expect(battleMods.ally.damagePct).toBe(15);
    expect(battleMods.enemy.damagePct).toBe(15);
    expect(battleMods.ally.evaPct).toBe(-10);
    expect(battleMods.enemy.evaPct).toBe(-10);
    expect(battleMods.ally.critRatePct).toBe(-10);
    expect(battleMods.enemy.critRatePct).toBe(-10);
    expect(battleMods.ally.stealthEvaPct).toBe(10);
    expect(battleMods.enemy.stealthEvaPct).toBe(10);

    // Check tinh_van reduces enemy intel level by 1 on a hostile sector in area
    const hostileNode = getMapNodes().find(
      (n) => cur.baseStates?.[n.id]?.faction === 'hostile'
    );
    if (hostileNode) {
      const baseWithIntel3: PilotAccount = {
        ...pilot,
        baseStates: {
          ...pilot.baseStates,
          [hostileNode.id]: {
            ...pilot.baseStates[hostileNode.id],
            life: {
              ...pilot.baseStates[hostileNode.id].life!,
              intelUntil: 100,
            },
          },
        },
      };
      expect(getEnemyIntelLevel(baseWithIntel3, hostileNode.id)).toBe(3);
      const withNebula = spawnWorldFxOp(
        baseWithIntel3,
        tinhVanRow,
        hostileNode.id,
        20,
        adminConfig.worldFx
      ).pilot;
      expect(getEnemyIntelLevel(withNebula, hostileNode.id)).toBe(2);
    }
  });

  it('3) applies base effect while active and removes it upon expiry (with end news)', () => {
    const { pilot, adminConfig } = makePilotWithDay(10);
    const centerId =
      getMapNodes().find((n) => Boolean(pilot.baseStates?.[n.id]?.life))?.id ??
      getMapNodes()[0].id;
    const meteorRow = DEFAULT_WORLD_FX_ROWS.find(
      (r) => r.id === 'mua_thien_thach_vt'
    )!;
    const calmRow = DEFAULT_WORLD_FX_ROWS.find((r) => r.id === 'lang_song')!;

    const sumAt = (p: PilotAccount) => {
      const refreshed = refreshBaseEffects(p, adminConfig);
      return sumEffectRows(
        refreshed.baseStates?.[centerId]?.life?.effectRows ?? []
      ).active;
    };

    const before = sumAt(pilot);
    const beforeNm = before.nmOutputPct ?? 0;
    const beforeSupplyDecay = before.supplyDecayPct ?? 0;

    let cur = spawnWorldFxOp(pilot, meteorRow, centerId, 10, adminConfig.worldFx).pilot;
    cur = spawnWorldFxOp(cur, calmRow, centerId, 10, adminConfig.worldFx).pilot;

    const duringEffects = sumAt(cur);
    expect(duringEffects.nmOutputPct ?? 0).toBe(beforeNm + 30);
    expect(duringEffects.supplyDecayPct ?? 0).toBe(beforeSupplyDecay - 50);

    // Advance past both durations (day 10 + 7 = 17) with chance 0 so nothing new spawns
    const noSpawnCfg: AdminConfig = {
      ...adminConfig,
      worldFx: {
        ...DEFAULT_WORLD_FX_CONFIG,
        chancePctPerDay: 0,
      },
    };
    const expired = tickWorldFxForDay(cur, 17, noSpawnCfg, () => 0.9);
    expect(expired.ended.length).toBe(2);
    expect(
      expired.news.filter((n) => n.kind === 'world_fx' && n.params?.phase === 'end').length
    ).toBe(2);

    const afterEffects = sumAt(expired.pilot);
    expect(afterEffects.nmOutputPct ?? 0).toBe(beforeNm);
    expect(afterEffects.supplyDecayPct ?? 0).toBe(beforeSupplyDecay);
    expect(getAreaEffectsAt(expired.pilot, centerId, adminConfig, 'vi').length).toBe(0);
  });

  it('4) when enabled is false, daily tick spawns nothing', () => {
    const { pilot, adminConfig } = makePilotWithDay(5);
    const disabledCfg: AdminConfig = {
      ...adminConfig,
      worldFx: {
        ...DEFAULT_WORLD_FX_CONFIG,
        enabled: false,
        chancePctPerDay: 100,
      },
    };
    const res = tickWorldFxForDay(pilot, 5, disabledCfg, () => 0.0);
    expect(res.spawned.length).toBe(0);
    expect(getAllActiveWorldFxViews(res.pilot, disabledCfg, 'vi').length).toBe(0);
  });
});
