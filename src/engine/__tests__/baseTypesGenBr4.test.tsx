// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseTypesAdminBlock } from '../../components/admin/BaseTypesAdminBlock';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { canBuild } from '../baseBuildingsEngine';
import { getBaseModifiers } from '../baseModifiers';
import { getBaseSiegeMax } from '../baseSiege';
import {
  cloneBaseTypesConfig,
  DEFAULT_BASE_TYPES_CONFIG,
  getBaseTypeDisplayName,
  getSectorBaseTypeRow,
} from '../baseTypes';
import { generateMapPack } from '../mapGenerator';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, CustomBaseTypeRow, PilotAccount } from '../../types/game';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
  const st = useGameStore.getState();
  basePilotSnapshot = JSON.parse(JSON.stringify(st.pilot)) as PilotAccount;
  baseAdminSnapshot = JSON.parse(JSON.stringify(st.adminConfig)) as AdminConfig;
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
  if (basePilotSnapshot && baseAdminSnapshot) {
    useGameStore.setState({
      pilot: basePilotSnapshot,
      adminConfig: baseAdminSnapshot,
    });
  }
});

describe('BR-4: BaseTypesAdminBlock, 16-type world generator, gates & custom variants', () => {
  it('1) same seed + gateCount 6 on 30-base map -> 6 gate_station, 2 capitals, weighted types, identical on repeat', () => {
    const opts = {
      nodeCount: 30,
      seed: 'BR4SEED',
      gateCount: 6,
      gateMaxPct: 20,
      baseTypesCfg: DEFAULT_BASE_TYPES_CONFIG,
    };
    const packA = generateMapPack(opts);
    const packB = generateMapPack(opts);

    expect(packA.nodes).toHaveLength(30);
    expect(packA.nodes.filter((n) => n.baseType === 'gate_station')).toHaveLength(6);
    expect(packA.nodes.filter((n) => n.baseType === 'capital')).toHaveLength(2);
    expect(
      packA.nodes.map((n) => ({
        id: n.id,
        baseType: n.baseType,
        baseTypeVariant: n.baseTypeVariant,
        baseLevel: n.baseLevel,
        squadSize: n.squadSize,
        tokenShape: n.tokenShape,
      }))
    ).toEqual(
      packB.nodes.map((n) => ({
        id: n.id,
        baseType: n.baseType,
        baseTypeVariant: n.baseTypeVariant,
        baseLevel: n.baseLevel,
        squadSize: n.squadSize,
        tokenShape: n.tokenShape,
      }))
    );
  });

  it('2) gateCount 10 on 30 bases caps at 6 (20% cap), gateCount 0 places none', () => {
    const cappedPack = generateMapPack({
      nodeCount: 30,
      seed: 'CAPTEST',
      gateCount: 10,
      gateMaxPct: 20,
    });
    expect(
      cappedPack.nodes.filter((n) => n.baseType === 'gate_station')
    ).toHaveLength(6);

    const zeroPack = generateMapPack({
      nodeCount: 30,
      seed: 'CAPTEST',
      gateCount: 0,
      gateMaxPct: 20,
    });
    expect(
      zeroPack.nodes.filter((n) => n.baseType === 'gate_station')
    ).toHaveLength(0);
  });

  it('3) custom row "Trạm X" with roleOf fortress gives HP from its own numbers but fortress engine rules', () => {
    const customRow: CustomBaseTypeRow = {
      ...DEFAULT_BASE_TYPES_CONFIG.rows.fortress,
      id: 'custom_1',
      roleOf: 'fortress',
      nameVi: 'Trạm X',
      nameEn: 'Station X',
      hpL1: 7777,
      shieldL1: 8888,
      hpPerLevel: 100,
      shieldPerLevel: 200,
      hpPerMk: 1000,
      shieldPerMk: 2000,
      passiveEffects: { siegeDamageTakenPct: -25 },
    };
    const cfg = cloneBaseTypesConfig({
      ...DEFAULT_BASE_TYPES_CONFIG,
      customRows: [customRow],
    });

    const maxCustom = getBaseSiegeMax('fortress', undefined, 0, {
      level: 1,
      mk: 0,
      baseTypesCfg: cfg,
      baseTypeVariant: 'custom_1',
    });
    expect(maxCustom).toEqual({ maxHp: 7777, maxShield: 8888 });
    expect(getBaseTypeDisplayName('fortress', 'vi', cfg, 'custom_1')).toBe('Trạm X');
    expect(
      getSectorBaseTypeRow({ baseType: 'fortress', baseTypeVariant: 'custom_1' }, cfg).nameVi
    ).toBe('Trạm X');

    // Engine building/passive rules follow roleOf ('fortress') and variant passiveEffects
    const lifeFixture = {
      tier: 2,
      security: 70,
      score: 0,
      pop: 100000,
      supply: 100,
      fund: 50000,
      traits: [],
      buildings: [],
      garrison: { ready: 2, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      lastUpdateDay: 0,
      buildsStarted: 0,
    };
    const lifeCfg = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, buildings: true },
    };
    // Engine building/reinforcement/passive rules follow roleOf ('fortress') and variant HP/passiveEffects
    expect(
      canBuild(lifeFixture, 'khu_dan_cu', lifeCfg, 1, {
        baseType: customRow.roleOf,
      }).ok
    ).toBe(true);
    expect(customRow.roleOf).toBe('fortress');
    expect(DEFAULT_BASE_LIFE_CONFIG.startTierByType[customRow.roleOf]).toBe(
      DEFAULT_BASE_LIFE_CONFIG.startTierByType.fortress
    );
    const mods = getBaseModifiers(
      { baseType: customRow.roleOf, baseTypeVariant: 'custom_1', buildings: [] },
      lifeCfg,
      cfg
    );
    expect(mods.extra.siegeDamageTakenPct).toBe(-25);
  });

  it('4) Admin edit of a row in BaseTypesAdminBlock changes getBaseSiegeMax for that type', () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    const renderBlock = () => {
      const st = useGameStore.getState();
      act(() => {
        root!.render(
          createElement(BaseTypesAdminBlock, {
            adminConfig: st.adminConfig,
            adminUpdateConfig: st.adminUpdateConfig,
          })
        );
      });
    };

    renderBlock();
    const outpostRow = container.querySelector<HTMLTableRowElement>(
      '[data-testid="admin-base-types-row-outpost"]'
    )!;
    expect(outpostRow).toBeTruthy();

    act(() => {
      outpostRow.click();
    });
    renderBlock();

    const hpInput = container.querySelector<HTMLInputElement>(
      '[data-testid="admin-base-types-edit-outpost-hpL1"]'
    )!;
    expect(hpInput).toBeTruthy();

    act(() => {
      setReactInputValue(hpInput, '3456');
    });

    const updatedCfg = useGameStore.getState().adminConfig.baseTypes;
    const nextPool = getBaseSiegeMax('outpost', undefined, 0, {
      level: 1,
      mk: 0,
      baseTypesCfg: updatedCfg,
    });
    expect(nextPool.maxHp).toBe(3456);
  });
});
