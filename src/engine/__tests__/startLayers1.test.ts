// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorldGenAdminBlock } from '../../components/admin/WorldGenAdminBlock';
import { setActiveMapPack } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { MapPackDefinition } from '../../types/game';
import { countStartLayers, generateMapPack } from '../mapGenerator';
import { createFreshCampaignState } from '../migration';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function computeBfsHops(pack: MapPackDefinition): Map<string, number> {
  const adj = new Map<string, string[]>(pack.nodes.map((n) => [n.id, []]));
  for (const lane of pack.lanes) {
    adj.get(lane.from)?.push(lane.to);
    adj.get(lane.to)?.push(lane.from);
  }
  const hops = new Map<string, number>([['start', 0]]);
  const queue = ['start'];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curHop = hops.get(cur) ?? 0;
    for (const nb of adj.get(cur) ?? []) {
      if (!hops.has(nb)) {
        hops.set(nb, curHop + 1);
        queue.push(nb);
      }
    }
  }
  return hops;
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

describe('TASK START-LAYERS-1 — starting defense layers around home base', () => {
  beforeEach(() => {
    setActiveMapPack(null);
    const fresh = createFreshCampaignState('Vance', 'striker');
    useGameStore.setState({
      ...fresh,
      battle: null,
      autoRepeatSession: null,
      screen: 'HANGAR',
      activeTab: 'map',
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
    setActiveMapPack(null);
  });

  it('1) startLayers 0 gives identical nodes/factions as omitting the option for a fixed seed', () => {
    const basePack = generateMapPack({ nodeCount: 24, seed: 'LAYER0SEED' });
    const zeroPack = generateMapPack({
      nodeCount: 24,
      seed: 'LAYER0SEED',
      startLayers: 0,
    });

    expect(zeroPack).toEqual(basePack);
    const baseFactions = Object.fromEntries(
      basePack.nodes.map((n) => [n.id, n.initialFaction])
    );
    const zeroFactions = Object.fromEntries(
      zeroPack.nodes.map((n) => [n.id, n.initialFaction])
    );
    expect(zeroFactions).toEqual(baseFactions);
    expect(countStartLayers(zeroPack)).toEqual({
      perLayer: [1],
      allied: 1,
      total: 24,
      maxLayers: countStartLayers(basePack).maxLayers,
      clamped: false,
    });
  });

  it('2) startLayers 2 on a 30-node pack makes hops <= 2 allied, enemy capital hostile, countStartLayers matching, and initialRaid target hops = 2', () => {
    const pack = generateMapPack({
      nodeCount: 30,
      seed: 'FORT30',
      startLayers: 2,
    });
    const hops = computeBfsHops(pack);
    const summary = countStartLayers(pack);

    const nodesHopsLe2 = pack.nodes.filter((n) => (hops.get(n.id) ?? 99) <= 2);
    expect(nodesHopsLe2.every((n) => n.initialFaction === 'allied')).toBe(true);
    expect(
      pack.nodes.filter((n) => n.initialFaction === 'allied')
    ).toHaveLength(nodesHopsLe2.length);

    const enemyCap = pack.nodes.find(
      (n) => n.id !== 'start' && n.baseType === 'capital'
    )!;
    expect(enemyCap.initialFaction).toBe('hostile');

    expect(summary.clamped).toBe(false);
    expect(summary.allied).toBe(nodesHopsLe2.length);
    expect(summary.perLayer).toHaveLength(3);
    expect(summary.perLayer[0]).toBe(1);
    expect(summary.perLayer[1]).toBe(
      pack.nodes.filter((n) => hops.get(n.id) === 1).length
    );
    expect(summary.perLayer[2]).toBe(
      pack.nodes.filter((n) => hops.get(n.id) === 2).length
    );

    expect(pack.initialRaid).not.toBeNull();
    expect(hops.get(pack.initialRaid!.target)).toBe(2);
    expect(hops.get(pack.initialRaid!.from)).toBe(3);
    const raidFromNode = pack.nodes.find(
      (n) => n.id === pack.initialRaid!.from
    )!;
    expect(raidFromNode.initialFaction).toBe('hostile');
  });

  it('3) clamp on 12-node pack with startLayers 9 sets clamped true, keeps a buffer ring, and updates WorldGenAdminBlock UI', () => {
    const pack12 = generateMapPack({
      nodeCount: 12,
      seed: 'SMALL12',
      startLayers: 9,
    });
    const hops = computeBfsHops(pack12);
    const summary = countStartLayers(pack12);
    const enemyCap = pack12.nodes.find(
      (n) => n.id !== 'start' && n.baseType === 'capital'
    )!;
    const enemyCapHop = hops.get(enemyCap.id)!;

    expect(summary.clamped).toBe(true);
    expect(summary.maxLayers).toBe(Math.max(0, enemyCapHop - 2));
    expect(summary.perLayer.length - 1).toBe(summary.maxLayers);
    expect(enemyCap.initialFaction).toBe('hostile');

    const bufferNodes = pack12.nodes.filter(
      (n) => (hops.get(n.id) ?? 99) === summary.maxLayers + 1
    );
    expect(bufferNodes.length).toBeGreaterThan(0);
    expect(bufferNodes.some((n) => n.initialFaction === 'hostile')).toBe(true);
    expect(bufferNodes.every((n) => n.initialFaction !== 'allied')).toBe(true);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(WorldGenAdminBlock));
    });

    const layerInput = container.querySelector<HTMLInputElement>(
      '[data-testid="world-gen-start-layers"]'
    )!;
    expect(layerInput.type).toBe('number');
    expect(layerInput.min).toBe('0');
    expect(layerInput.getAttribute('max')).toBeNull();
    expect(layerInput.value).toBe('2');
    expect(
      container.querySelector('[data-testid="world-gen-start-layers-hint"]')
        ?.textContent
    ).toContain('0 = chỉ có căn cứ gốc như trước');

    const nodeInput = container.querySelector<HTMLInputElement>(
      '[data-testid="world-gen-node-count"]'
    )!;
    setInputValue(nodeInput, '12');
    setInputValue(layerInput, '9');
    expect(
      container.querySelector('[data-testid="world-gen-start-layers-example"]')
        ?.textContent
    ).toContain('bản đồ này chỉ chứa tối đa');
  });
});
