// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_MYSTERY_BOXES_CONFIG, cloneMysteryBoxesConfig } from '../../data/mysteryBoxes';
import { initBaseLife } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import { applyMysteryBoxRoll, getMysteryBoxStockCount } from '../../engine/mysteryBoxes';
import { getBaseNmStorageCap } from '../../engine/nanoMaterial';
import { generateWpMarketOffers } from '../../engine/shop';
import { syncPilotStorytellerState } from '../../engine/worldOps';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, BattleState, PilotAccount, WorldOp } from '../../types/game';
import { ChiVienArrivalBanner } from '../ChiVienArrivalBanner';
import { getBaseMapStatusBadges } from '../mapStatusBadges';
import { PrestageDialog } from '../PrestageDialog';
import { TradeRoutesCommandBlock } from '../command/TradeRoutesBlock';
import { WorldOpsOverviewBlock } from '../command/WorldOpsOverviewBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function mount(node: React.ReactElement) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
}

describe('UI-PACK-3', () => {
  beforeEach(() => {
    useGameStore.getState().setLanguage('vi');
    const st = useGameStore.getState();
    basePilotSnapshot = clonePilot(st.pilot);
    baseAdminSnapshot = cloneAdmin(st.adminConfig);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
    }
    container?.remove();
    container = null;
    root = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
        wpMarketOffers: [],
        battle: null,
      });
    }
  });

  it('1) op badge on map node and enemy overview line', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const alliedNode = getMapNodes().find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
    )!;
    const op: WorldOp = {
      id: 'op_test_1',
      faction: 'hostile',
      kind: 'pha_hoai',
      subKind: 'phong_toa_tiep_te',
      targetId: alliedNode.id,
      areaIds: [alliedNode.id],
      startDay: 0,
      activeFromDay: 3,
      endDay: 13,
      status: 'countdown',
    };
    pilot.worldClock = { ...pilot.worldClock, worldDay: 0 };
    pilot.storyteller = syncPilotStorytellerState({
      hostile: { points: 0, quietUntilDay: 0, ops: [op], history: [] },
      allied: { points: 0, quietUntilDay: 0, ops: [], history: [] },
    });
    useGameStore.setState({ pilot });

    const badges = getBaseMapStatusBadges(pilot, alliedNode.id, useGameStore.getState().adminConfig);
    const opBadge = badges.find((b) => b.kind === 'worldOp');
    expect(opBadge).toBeDefined();
    expect(opBadge?.worldOpDaysLeft).toBe(3);

    mount(createElement(WorldOpsOverviewBlock));
    expect(container!.querySelector('[data-testid="overview-enemy-ops-title"]')?.textContent).toContain('1');
    expect(container!.querySelector('[data-testid="overview-enemy-op-op_test_1"]')?.textContent).toContain('Phá hoại');
  });

  it('2) allied op launch disabled shows missing points reason', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.storyteller = syncPilotStorytellerState({
      hostile: { points: 0, quietUntilDay: 0, ops: [], history: [] },
      allied: { points: 20, quietUntilDay: 0, ops: [], history: [] },
    });
    useGameStore.setState({ pilot });

    mount(createElement(WorldOpsOverviewBlock));
    const toggle = container!.querySelector(
      '[data-testid="overview-allied-ops-toggle"]'
    ) as HTMLButtonElement;
    act(() => {
      toggle.click();
    });
    const launchBtn = container!.querySelector(
      '[data-testid="allied-op-launch-pha_hoai"]'
    ) as HTMLButtonElement;
    expect(launchBtn.disabled).toBe(true);
    const reason = container!.querySelector(
      '[data-testid="allied-op-reason-pha_hoai"]'
    )?.textContent;
    expect(reason).toContain('Thiếu 100 điểm');
  });

  it('3) reinforcement arrival banner shows ally and enemy text', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const node = getMapNodes()[0];

    mount(
      createElement(ChiVienArrivalBanner, {
        banner: { side: 'ally', sourceId: node.id, count: 3, round: 2 },
        pilot,
        adminConfig: useGameStore.getState().adminConfig,
      })
    );
    expect(
      container!.querySelector('[data-testid="battle-chivien-banner"]')?.textContent
    ).toContain('[Chi viện] 3 GEAR từ');

    act(() => {
      root!.unmount();
    });
    container!.remove();

    mount(
      createElement(ChiVienArrivalBanner, {
        banner: { side: 'enemy', sourceId: node.id, count: 2, round: 3 },
        pilot,
        adminConfig: useGameStore.getState().adminConfig,
      })
    );
    expect(
      container!.querySelector('[data-testid="battle-chivien-banner"]')?.textContent
    ).toContain('[Địch chi viện] 2 GEAR thuộc');
  });

  it('4) trade route row opens detail dialog with reason', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    pilot.tradeRoutes = {
      month: 1,
      routes: [
        {
          a: nodes[0].id,
          b: nodes[1].id,
          path: [nodes[0].id, nodes[1].id],
          value: 2100,
          status: 'blocked',
          reason: 'raid',
          faction: 'allied',
        },
      ],
    };
    useGameStore.setState({ pilot });

    mount(createElement(TradeRoutesCommandBlock));
    expect(
      container!.querySelector('[data-testid="command-bases-trade-title"]')?.textContent
    ).toContain('1 bị chặn');
    const rowBtn = container!.querySelector(
      `[data-testid="trade-route-row-${nodes[0].id}-${nodes[1].id}"]`
    ) as HTMLButtonElement;
    act(() => {
      rowBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="trade-route-detail-dialog"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="trade-route-detail-reason"]')?.textContent
    ).toContain('tấn công');
  });

  it('5) WP shop box offer appears at 100% rate and buying adds the box', () => {
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    const boxCfg = cloneMysteryBoxesConfig(DEFAULT_MYSTERY_BOXES_CONFIG);
    const targetRow = boxCfg.rows.find((r) => r.id === 'hom_vat_tu_bi_an_thuong')!;
    targetRow.enabled = true;
    targetRow.wpShop = {
      sell: true,
      priceWp: 40,
      ratePct: 100,
      stockMin: 2,
      stockMax: 2,
    };
    admin.mysteryBoxes = boxCfg;

    const offers = generateWpMarketOffers(
      { minOffers: 2, maxOffers: 2, adminConfig: admin },
      () => 0.5
    );
    const boxOffer = offers.find(
      (o) => o.kind === 'mystery_box' && o.boxRowId === targetRow.id
    );
    expect(boxOffer).toBeDefined();
    expect(boxOffer?.stock).toBe(2);
    // Guaranteed offers were not pushed out
    expect(offers.filter((o) => o.kind === 'equipment_crate' || o.kind === 'enchant_stone').length).toBeGreaterThanOrEqual(2);

    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.warPoints = 200;
    pilot.consumables = [];
    useGameStore.setState({ pilot, adminConfig: admin, wpMarketOffers: offers });

    const buyRes = useGameStore.getState().buyWpMarketOffer(boxOffer!.id);
    expect(buyRes.ok).toBe(true);
    expect(
      getMysteryBoxStockCount(useGameStore.getState().pilot.consumables, targetRow.id)
    ).toBe(1);
    const updatedOffer = useGameStore
      .getState()
      .wpMarketOffers.find((o) => o.id === boxOffer!.id);
    expect(updatedOffer?.stock).toBe(1);
    expect(updatedOffer?.soldOut).toBe(false);
  });

  it('6) nano box overflow is sold at base market and never hits commander wallet', () => {
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    const baseLifeCfg = sanitizeBaseLifeConfig(admin.baseLife);
    baseLifeCfg.nano = { ...(baseLifeCfg.nano ?? { enabled: true }), enabled: true } as typeof baseLifeCfg.nano;
    admin.baseLife = baseLifeCfg;

    const rawPilot = clonePilot(useGameStore.getState().pilot);
    const pilot = initBaseLife(rawPilot, baseLifeCfg, undefined, 'nano-test', 0);
    const capId =
      getMapNodes().find(
        (n) =>
          n.baseType === 'capital' &&
          pilot.baseStates?.[n.id]?.faction === 'allied'
      )?.id ?? getMapNodes()[0].id;
    const capState = pilot.baseStates![capId];
    capState.faction = 'allied';
    capState.status = 'operational';
    const node = getMapNodes().find((n) => n.id === capId)!;
    const storageCap = getBaseNmStorageCap(
      capState.life!,
      node.baseType,
      baseLifeCfg,
      admin.baseTypes,
      node.baseTypeVariant
    );
    capState.life!.nmStock = Math.max(0, storageCap - 100);
    const walletBefore = pilot.credits;
    const baseFundBefore = capState.life!.fund;

    const res = applyMysteryBoxRoll(
      pilot,
      {
        rowId: 'hom_nano_bi_an_thuong',
        content: 'nano',
        itemKind: 'nano',
        jackpot: false,
        family: 'nano',
        tier: 1,
        itemId: 'nano_t1',
        qty: 600,
      },
      DEFAULT_MYSTERY_BOXES_CONFIG,
      admin,
      () => 0.5,
      capId
    );
    expect(res.granted.nanoBaseId).toBe(capId);
    expect(res.granted.qty).toBe(100);
    expect(res.granted.nanoSold).toBe(500);
    expect(res.pilot.credits).toBe(walletBefore);
    expect(res.pilot.baseStates![capId].life!.nmStock).toBe(storageCap);
    expect(res.pilot.baseStates![capId].life!.fund).toBeGreaterThanOrEqual(baseFundBefore);
  });

  it('7) prestage reinforcement line hides enemy details when base intel is 0', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    let enemyNode = nodes.find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction !== 'allied' &&
        getEnemyIntelLevel(pilot, n.id) === 0
    );
    if (!enemyNode) {
      enemyNode = nodes.find((n) => n.baseType === 'capital' && pilot.baseStates?.[n.id]?.faction !== 'allied') ?? nodes[nodes.length - 1];
      pilot.unlockedSectorIds = [];
      pilot.admirals = undefined;
      if (pilot.baseStates) {
        for (const k of Object.keys(pilot.baseStates)) {
          if (k === enemyNode.id) {
            pilot.baseStates[k] = {
              ...pilot.baseStates[k],
              faction: 'hostile',
              life: pilot.baseStates[k].life
                ? { ...pilot.baseStates[k].life!, intelUntil: undefined, intelLv2Until: undefined }
                : undefined,
            };
          } else {
            pilot.baseStates[k] = {
              ...pilot.baseStates[k],
              faction: 'hostile',
            };
          }
        }
      }
    }
    expect(getEnemyIntelLevel(pilot, enemyNode.id)).toBe(0);
    const battle = {
      sectorId: enemyNode.id,
      kind: 'assault',
      round: 1,
      phase: 'prestage',
      units: [],
      logs: [],
      turnOrder: [],
      activeTurnIndex: 0,
      lifeInfo: {
        band: {
          key: 'stable',
          min: 0,
          max: 100,
          labelVi: 'Ổn định',
          labelEn: 'Stable',
          colorHex: '#22c55e',
          raidChanceMult: 1,
          incomeMult: 1,
        },
        score: 70,
        garrisonJoined: 0,
        chiVien: [
          {
            id: enemyNode.id,
            n: 3,
            arrived: false,
            side: 'enemy',
            arriveRound: 2,
          },
        ],
      },
    } as unknown as BattleState;
    useGameStore.setState({ pilot, battle });

    mount(
      createElement(PrestageDialog, {
        battle,
        supplyRows: [],
        autoLoopActive: false,
        lang: 'vi',
        t: (k, vars) => translate('vi', k, vars),
        pilot,
        adminConfig: useGameStore.getState().adminConfig,
        onConfirm: () => {},
        onCancel: () => {},
      })
    );
    const enemyLine = container!.querySelector(
      '[data-testid="prestage-info-chivien-enemy"]'
    )?.textContent;
    expect(enemyLine).toBe('Địch có thể nhận chi viện');
  });
});
