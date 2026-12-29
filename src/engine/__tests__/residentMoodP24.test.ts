import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type { BaseLifeState } from '../../types/game';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';
import { applyBaseOwnerChange } from '../baseCapture';
import { getBaseJobsView } from '../baseJobs';
import { computePopulationStep, initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { createFreshCampaignState } from '../migration';
import {
  applyYearlySettlementPass,
  getHappinessView,
  getLoyaltyPct,
  getNationHappiness,
  stepBaseHappiness,
} from '../residentMood';

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 10000,
    supply: 40,
    score: 50,
    traits: [],
    fund: 10000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'mo_khai_thac', level: 3, doneDay: null }],
    lastUpdateDay: 0,
    happiness: 50,
    ...overrides,
  };
}

describe('P2-4 — Resident Mood (Happiness, Strike/Enthusiasm, Settled, Yearly Pass, Capture Unrest)', () => {
  it('1) happiness drifts 1/day toward target (with band, supply, welfare, tax, unrest terms)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    // score 10 -> rat_an_toan (+10), supply 80 -> +10, full employment (large building), 0 unrest -> target = 70
    const life = makeLife({
      pop: 100,
      score: 10,
      supply: 80,
      happiness: 50,
      buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
      settled: 70,
      cohorts: [30],
      unrest: 0,
      settledV1Applied: true,
    });
    const view = getHappinessView(life, 'outpost', cfg, { faction: 'allied' });
    expect(view.parts.band).toBe(10);
    expect(view.parts.supply).toBe(10);
    expect(view.target).toBe(70);

    // 1 day -> +1; 5 days -> +5; 30 days -> clamped at target 70
    expect(stepBaseHappiness(life, 1, 'outpost', cfg, { faction: 'allied' })).toBe(51);
    expect(stepBaseHappiness(life, 5, 'outpost', cfg, { faction: 'allied' })).toBe(55);
    expect(stepBaseHappiness(life, 30, 'outpost', cfg, { faction: 'allied' })).toBe(70);
  });

  it('2) strike (<30 -> 70%) and enthusiasm (>=70 -> 125%) apply to tax output; mood OFF leaves pop step identical', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const baseLife = makeLife({
      pop: 5000,
      buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
    });

    const normal = getBaseJobsView({ ...baseLife, happiness: 50 }, 'outpost', cfg);
    const strike = getBaseJobsView({ ...baseLife, happiness: 25 }, 'outpost', cfg);
    const enthusiasm = getBaseJobsView({ ...baseLife, happiness: 75 }, 'outpost', cfg);

    expect(normal.taxIncome).toBeGreaterThan(0);
    expect(strike.taxIncome).toBeCloseTo(Math.round(normal.taxIncome * 0.7), -1);
    expect(enthusiasm.taxIncome).toBeCloseTo(Math.round(normal.taxIncome * 1.25), -1);
    expect(strike.groups.mining.output).toBeCloseTo(normal.groups.mining.output * 0.7, 1);
    expect(enthusiasm.groups.mining.output).toBeCloseTo(
      normal.groups.mining.output * 1.25,
      1
    );

    // Hard limit: mood.enabled = false -> population step identical regardless of happiness/settled
    const offCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    offCfg.mood!.enabled = false;
    const stepA = computePopulationStep({
      pop: 10000,
      popCarry: 0.25,
      maxPop: 50000,
      basePopCap: 50000,
      ownerScore: 70,
      supply: 20,
      days: 10,
      cfg: offCfg,
    });
    const stepB = computePopulationStep({
      pop: 10000,
      popCarry: 0.25,
      maxPop: 50000,
      basePopCap: 50000,
      ownerScore: 70,
      supply: 20,
      days: 10,
      cfg: offCfg,
      happiness: 5,
      settled: 9000,
    });
    expect(stepB).toEqual(stepA);
    expect(stepB.pushUnhappy).toBe(0);
  });

  it('3) getNationHappiness computes pop-weighted average across operational bases', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const fresh = createFreshCampaignState('Cmdr', 'striker', () => 0.5);
    const pilot = initBaseLife(fresh.pilot, cfg);
    const nodes = getMapNodes();
    expect(nodes.length).toBeGreaterThanOrEqual(2);

    // Zero out all allied bases, then configure 2 operational allied bases with known pop & happiness
    for (const n of nodes) {
      if (pilot.baseStates?.[n.id]?.faction === 'allied' && pilot.baseStates[n.id].life) {
        pilot.baseStates![n.id] = {
          ...pilot.baseStates![n.id],
          status: 'operational',
          life: { ...pilot.baseStates![n.id].life!, pop: 0, happiness: 50 },
        };
      }
    }
    pilot.baseStates![nodes[0].id] = {
      ...pilot.baseStates![nodes[0].id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ pop: 1000, happiness: 80 }),
    };
    pilot.baseStates![nodes[1].id] = {
      ...pilot.baseStates![nodes[1].id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ pop: 3000, happiness: 40 }),
    };

    // Weighted average = (1000 * 80 + 3000 * 40) / 4000 = 50
    expect(getNationHappiness(pilot, 'allied', cfg, nodes)).toBe(50);

    // Change base 0 to 100 -> (1000 * 100 + 3000 * 40) / 4000 = 55
    pilot.baseStates![nodes[0].id].life!.happiness = 100;
    expect(getNationHappiness(pilot, 'allied', cfg, nodes)).toBe(55);
  });

  it('4) settled residents leave half as much (settledPushMult = 0.5) and pushUnhappy is returned separately', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const common = {
      pop: 10000,
      popCarry: 0,
      maxPop: 50000,
      basePopCap: 50000,
      ownerScore: 80, // danger push
      supply: 20, // low supply push
      days: 10,
      cfg,
      happiness: 20, // below unhappyPushBelow (40) -> pushUnhappy = (20/40)*0.3 = 0.15
    };
    const allUnsettled = computePopulationStep({ ...common, settled: 0 });
    const allSettled = computePopulationStep({ ...common, settled: 10000 });

    expect(allUnsettled.pushUnhappy).toBeCloseTo(0.15, 6);
    expect(allSettled.pushUnhappy).toBeCloseTo(0.15, 6);
    expect(allUnsettled.left).toBeGreaterThan(0);
    // pushPop for allSettled = 10000 - 10000 * (1 - 0.5) = 5000 => exactly half the leavers
    expect(allSettled.left).toBeCloseTo(allUnsettled.left * 0.5, 6);
  });

  it('5) yearly settlement pass moves old cohorts + 50% unrest to settled with news; capture turns settled into unrest', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const fresh = createFreshCampaignState('Cmdr', 'striker', () => 0.5);
    const pilot = initBaseLife(fresh.pilot, cfg);
    const nodes = getMapNodes();
    const alliedNode = nodes.find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital'
    )!;
    const hostileNode = nodes.find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'hostile' &&
        n.baseType !== 'capital'
    )!;

    // Zero other bases so nation total is clean
    for (const n of nodes) {
      if (n.id !== alliedNode.id && n.id !== hostileNode.id && pilot.baseStates?.[n.id]?.life) {
        pilot.baseStates![n.id].life = {
          ...pilot.baseStates![n.id].life!,
          pop: 0,
          settled: 0,
          cohorts: [0],
          unrest: 0,
          settledV1Applied: true,
        };
      }
    }

    pilot.baseStates![alliedNode.id] = {
      ...pilot.baseStates![alliedNode.id],
      status: 'operational',
      life: makeLife({
        pop: 1000,
        settled: 400,
        cohorts: [200],
        unrest: 400,
        settledV1Applied: true,
      }),
    };
    pilot.baseStates![hostileNode.id] = {
      ...pilot.baseStates![hostileNode.id],
      status: 'operational',
      life: makeLife({
        pop: 1000,
        settled: 500,
        cohorts: [300],
        unrest: 200,
        settledV1Applied: true,
      }),
    };

    // Yearly pass: allied cohorts 200 + 50% of 400 unrest = +400 settled -> settled=800, unrest=200, cohorts=[0]
    // hostile cohorts 300 + 50% of 200 unrest = +400 settled -> settled=900, unrest=100, cohorts=[0]
    const pass = applyYearlySettlementPass(pilot, 2151, 360, cfg, nodes);
    const alliedAfter = pass.pilot.baseStates![alliedNode.id].life!;
    const hostileAfter = pass.pilot.baseStates![hostileNode.id].life!;

    expect(alliedAfter.settled).toBe(800);
    expect(alliedAfter.unrest).toBe(200);
    expect(alliedAfter.cohorts).toEqual([0]);
    expect(hostileAfter.settled).toBe(900);
    expect(hostileAfter.unrest).toBe(100);
    expect(pass.alliedTotalSettled).toBe(400);
    expect(pass.hostileTotalSettled).toBe(400);
    expect(getLoyaltyPct(alliedAfter, alliedNode.baseType, cfg)).toBe(80);

    // Check 'residents' news formatting (per allied base + nation summary)
    const baseNews = pass.news.find(
      (n) => n.kind === 'residents' && n.params?.type === 'base_settle'
    );
    const nationNews = pass.news.find(
      (n) => n.kind === 'residents' && n.params?.type === 'nation_settle'
    );
    expect(baseNews).toBeDefined();
    expect(nationNews).toBeDefined();
    const baseText = formatWorldNewsParts(baseNews!, {
      lang: 'vi',
      t,
      bands: cfg.security.bands,
    }).bodyText;
    const nationText = formatWorldNewsParts(nationNews!, {
      lang: 'vi',
      t,
      bands: cfg.security.bands,
    }).bodyText;
    expect(baseText).toContain('+400 cư dân định cư tại ');
    expect(nationText).toBe('Định cư năm 2151: +400 cư dân');

    // Capture: owner change on alliedNode -> after takeover losses, unrest = settled, settled = 0, cohorts = [pop - unrest]
    const captured = applyBaseOwnerChange(
      pass.pilot,
      alliedNode.id,
      'hostile',
      361,
      'assault',
      { baseLifeCfg: cfg }
    );
    expect(captured.changed).toBe(true);
    const capLife = captured.pilot.baseStates![alliedNode.id].life!;
    expect(capLife.settled).toBe(0);
    expect(capLife.unrest).toBe(Math.min(capLife.pop, 800));
    expect(capLife.cohorts).toEqual([capLife.pop - capLife.unrest!]);
  });
});
