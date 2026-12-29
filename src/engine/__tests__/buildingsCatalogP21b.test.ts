import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingDisplayName,
  getBuildingEffectFormulaValue,
  sanitizeBaseBuildingCatalog,
} from '../../data/baseBuildings';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState } from '../../types/game';
import { canBuild, getUsedBuildSlots } from '../baseBuildingsEngine';
import { pickNextBuild } from '../baseGovernment';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { createFreshCampaignState } from '../migration';

const P21B_IDS = [
  'mo_khai_thac',
  'khu_am_thuc',
  'tram_thuong_mai',
  'xuong_che_tao',
  'trung_tam_tai_chinh',
  'mega_transport_hub',
  'nha_may_cong_nghiep',
  'trung_tam_thuong_mai',
  'tram_y_te',
  'truong_hoc',
  'cong_vien_sinh_thai',
  'dich_vu_dan_sinh',
  'khu_vui_choi',
  'trung_tam_van_hoa',
  'hoc_vien',
  'truong_bay_dan_su',
  'khu_nghi_duong',
  'dau_truong_hologram',
  'may_phat_khien',
  'thap_laser',
  'tru_so_ham_doi',
  'luoi_min',
  'tram_gay_nhieu',
  'be_ten_lua_phong_khong',
  'phao_railgun',
  'ten_lua_tam_xa',
  'tt_uav_drone',
  'ten_lua_hanh_trinh',
  'tram_radar',
  'trung_tam_logistics',
  'tong_hanh_dinh',
  'cang_tau_chien',
  'la_chan_thu_do',
  'toa_tham_phan_cap_cao',
  'trung_tam_ket_gioi',
  'tram_van_tai',
  'kho_phu',
  'trai_tam_cu',
] as const;

function makeCapitalLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 5,
    pop: 100000,
    supply: 80,
    score: 10,
    traits: [],
    fund: 500000,
    fundWp: 500,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    buildsStarted: 5,
    ...overrides,
  };
}

describe('P2-1b Building catalog v2', () => {
  it('all 38 new rows exist with unique ids and survive the sanitizer', () => {
    expect(P21B_IDS).toHaveLength(38);
    const ids = DEFAULT_BASE_BUILDINGS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);

    const sanitized = sanitizeBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS, {
      buildingsV2Applied: true,
      buildingsCatalogV2Applied: true,
    });
    const byId = new Map(sanitized.map((b) => [b.id, b]));
    for (const id of P21B_IDS) {
      const def = byId.get(id);
      expect(def, `missing ${id}`).toBeDefined();
      expect(def!.maxLevel).toBe(15);
    }

    // Sub buildings take no slot and trai_tam_cu is deploy-only at level 0
    expect(
      getUsedBuildSlots(
        {
          buildings: [
            { id: 'tram_van_tai', level: 1, doneDay: null },
            { id: 'kho_phu', level: 1, doneDay: null },
          ],
        },
        DEFAULT_BASE_LIFE_CONFIG
      )
    ).toBe(0);
    const campCheck = canBuild(
      makeCapitalLife({ tier: 1 }),
      'trai_tam_cu',
      DEFAULT_BASE_LIFE_CONFIG,
      5,
      { baseType: 'outpost', faction: 'allied' }
    );
    expect(campCheck.ok).toBe(false);
    expect(campCheck.reason).toBe('deploy_only');

    // civilLevelOffset caps at -3
    const flightSchool = byId.get('truong_bay_dan_su')!;
    const offsetFormula = flightSchool.effects!.find(
      (f) => f.key === 'civilLevelOffset'
    )!;
    expect(getBuildingEffectFormulaValue(offsetFormula, 13)).toBe(-3);

    // kho_tiep_te has nmStorageCapPlus
    const kho = byId.get('kho_tiep_te')!;
    expect(
      kho.effects?.some(
        (f) => f.key === 'nmStorageCapPlus' && f.atL1 === 100000 && f.perLevel === 100000
      )
    ).toBe(true);
  });

  it('may_phat_khien name at L7 = "Máy phát khiên Lớn"', () => {
    const def = DEFAULT_BASE_BUILDINGS.find((b) => b.id === 'may_phat_khien')!;
    expect(getBuildingDisplayName(def, 7)).toBe('Máy phát khiên Lớn');
  });

  it("enemy capital gets 'faction_only' for toa_tham_phan_cap_cao", () => {
    const cfg = sanitizeBaseLifeConfig(cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG));
    const enemyCheck = canBuild(
      makeCapitalLife(),
      'toa_tham_phan_cap_cao',
      cfg,
      10,
      { baseType: 'capital', faction: 'hostile' }
    );
    expect(enemyCheck.ok).toBe(false);
    expect(enemyCheck.reason).toBe('faction_only');

    const alliedCheck = canBuild(
      makeCapitalLife(),
      'toa_tham_phan_cap_cao',
      cfg,
      10,
      { baseType: 'capital', faction: 'allied' }
    );
    expect(alliedCheck.ok).toBe(true);
  });

  it('auto-build never picks mo_khai_thac while autoBuildSkipInactive is ON', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    expect(cfg.buildings.autoBuildSkipInactive).toBe(true);
    cfg.autoBuild!.priorityFrontline = ['mo_khai_thac'];
    cfg.autoBuild!.priorityInterior = ['mo_khai_thac'];
    cfg.buildings.catalog = [
      DEFAULT_BASE_BUILDINGS.find((b) => b.id === 'mo_khai_thac')!,
    ];

    const fresh = createFreshCampaignState();
    const pilot = initBaseLife(fresh.pilot, cfg);
    const alliedNode = getMapNodes().find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied' && n.baseType !== 'capital'
    )!;
    const baseState = pilot.baseStates![alliedNode.id];
    baseState.life = makeCapitalLife({
      tier: 1,
      fund: 500000,
      buildings: [{ id: 'tram_van_tai', level: 1, doneDay: null }],
    });

    const pick = pickNextBuild(pilot, alliedNode, baseState, 10, cfg);
    expect(pick.action).toBe('none');
  });
});
