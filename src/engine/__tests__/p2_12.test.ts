import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState, PilotAccount } from '../../types/game';
import { initBaseLife } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { createFreshCampaignState } from '../migration';
import { computeYearlySocialPool } from '../refugeeCamp';
import {
  computeSocialCampaignWillingness,
  runGovernmentAutoSocialCampaigns,
  startCampaign,
  tickSocialFundCampaignsForDay,
} from '../socialFundCampaign';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 100000,
    supply: 80,
    score: 10,
    traits: [],
    fund: 50000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
    lastUpdateDay: 0,
    happiness: 60,
    settled: 80000,
    cohorts: [20000],
    unrest: 0,
    settledV1Applied: true,
    ...overrides,
  };
}

function makeTestPilot(): { pilot: PilotAccount; alliedId: string; hostileId: string } {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  const fresh = createFreshCampaignState('P2-12 Tester', 'striker', () => 0.5);
  const pilot = initBaseLife(fresh.pilot, cfg);
  const nodes = getMapNodes();
  const alliedNode = nodes.find(
    (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
  )!;
  const hostileNode = nodes.find(
    (n) => pilot.baseStates?.[n.id]?.faction === 'hostile'
  )!;
  return { pilot, alliedId: alliedNode.id, hostileId: hostileNode.id };
}

describe('P2-12 — Social fund campaign ("Kêu gọi ủng hộ")', () => {
  it('1) second campaign in the same year draws from reduced pool and raises less', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const { pilot, alliedId } = makeTestPilot();
    const initialPool = computeYearlySocialPool(100000, 60);
    const seeded: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates![alliedId],
          status: 'operational',
          underAttack: false,
          life: makeLife({
            happiness: 60,
            socialFund: 0,
            socialFundPool: initialPool,
            socialFundPoolYear: 2150,
          }),
        },
      },
    };

    const s1 = startCampaign(seeded, alliedId, 'xay_dung', 'commander', {
      day: 0,
      rawCfg: cfg,
    });
    expect(s1.ok).toBe(true);
    const t1 = tickSocialFundCampaignsForDay(s1.pilot, 30, cfg);
    const life1 = t1.pilot.baseStates![alliedId].life!;
    const raised1 = life1.socialFund ?? 0;
    expect(raised1).toBeGreaterThan(0);
    expect(life1.socialFundPool).toBe(initialPool - raised1);
    expect(life1.socialFundTags?.xay_dung).toBe(raised1);
    expect(
      t1.news.some(
        (n) => n.sectorId === alliedId && n.params?.type === 'social_campaign_done'
      )
    ).toBe(true);

    // Wait out 3-month (90-day) cooldown from startDay 0, still inside year 2150
    const s2 = startCampaign(t1.pilot, alliedId, 'xay_dung', 'commander', {
      day: 90,
      rawCfg: cfg,
    });
    expect(s2.ok).toBe(true);
    const t2 = tickSocialFundCampaignsForDay(s2.pilot, 120, cfg);
    const life2 = t2.pilot.baseStates![alliedId].life!;
    const raised2 = (life2.socialFund ?? 0) - raised1;
    expect(raised2).toBeGreaterThan(0);
    expect(raised2).toBeLessThan(raised1);
    expect(life2.socialFundTags?.xay_dung).toBe(raised1 + raised2);
  });

  it('2) cooldown blocks a new campaign until cooldownMonths after last start (and hostile is gov-only)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const { pilot, alliedId, hostileId } = makeTestPilot();
    const seeded: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates![alliedId],
          status: 'operational',
          life: makeLife(),
        },
        [hostileId]: {
          ...pilot.baseStates![hostileId],
          status: 'operational',
          life: makeLife(),
        },
      },
    };

    const hostCmdr = startCampaign(seeded, hostileId, 'xay_dung', 'commander', {
      day: 0,
      rawCfg: cfg,
    });
    expect(hostCmdr.ok).toBe(false);
    expect(hostCmdr.reason).toBe('hostile_gov_only');

    const s1 = startCampaign(seeded, alliedId, 'xay_dung', 'commander', {
      day: 10,
      rawCfg: cfg,
    });
    expect(s1.ok).toBe(true);

    // Finish campaign at day 40 (1 month = 30 days)
    const done = tickSocialFundCampaignsForDay(s1.pilot, 40, cfg);
    expect(done.pilot.baseStates![alliedId].life!.socialFundCampaign).toBeUndefined();

    // Still inside 3-month (90-day) cooldown from startDay 10 -> next allowed day is 100
    const blocked = startCampaign(done.pilot, alliedId, 'xay_dung', 'commander', {
      day: 70,
      rawCfg: cfg,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('cooldown');
    expect(blocked.cooldownRemainingMonths).toBe(1);

    const allowed = startCampaign(done.pilot, alliedId, 'xay_dung', 'commander', {
      day: 100,
      rawCfg: cfg,
    });
    expect(allowed.ok).toBe(true);
  });

  it('3) low willingness below refuseBelowWillingness raises 0 and leaves pool untouched', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const { pilot, alliedId } = makeTestPilot();
    const pool = 10000;
    const seeded: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates![alliedId],
          status: 'operational',
          underAttack: false,
          life: makeLife({
            happiness: 20,
            settled: 0,
            cohorts: [100000],
            unrest: 0,
            socialFund: 500,
            socialFundPool: pool,
            socialFundPoolYear: 2150,
          }),
        },
      },
    };

    const s1 = startCampaign(seeded, alliedId, 'xay_dung', 'commander', {
      day: 0,
      rawCfg: cfg,
    });
    expect(s1.ok).toBe(true);
    const done = tickSocialFundCampaignsForDay(s1.pilot, 30, cfg);
    const life = done.pilot.baseStates![alliedId].life!;
    expect(life.socialFund).toBe(500);
    expect(life.socialFundPool).toBe(pool);
    expect(life.socialFundTags).toBeUndefined();
    expect(
      done.news.some(
        (n) => n.sectorId === alliedId && n.params?.type === 'social_campaign_refused'
      )
    ).toBe(true);
  });

  it('4) threat raises willingness by +0.3 for quoc_phong', () => {
    const calm = computeSocialCampaignWillingness({
      happiness: 50,
      loyaltyPct: 40,
      purpose: 'quoc_phong',
      isThreatened: false,
      campOpen: false,
    });
    const threatened = computeSocialCampaignWillingness({
      happiness: 50,
      loyaltyPct: 40,
      purpose: 'quoc_phong',
      isThreatened: true,
      campOpen: false,
    });
    const buildWhenThreatened = computeSocialCampaignWillingness({
      happiness: 50,
      loyaltyPct: 40,
      purpose: 'xay_dung',
      isThreatened: true,
      campOpen: false,
    });

    expect(calm).toBeCloseTo(0.6, 5);
    expect(threatened).toBeCloseTo(0.9, 5);
    expect(threatened - calm).toBeCloseTo(0.3, 5);
    expect(buildWhenThreatened).toBeCloseTo(calm, 5);
  });

  it('5) government auto starts quoc_phong for a besieged poor base (both factions)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const { pilot, alliedId, hostileId } = makeTestPilot();
    const seeded: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates![alliedId],
          status: 'operational',
          underAttack: true,
          life: makeLife({ fund: 100, score: 20 }),
        },
        [hostileId]: {
          ...pilot.baseStates![hostileId],
          status: 'operational',
          underAttack: true,
          life: makeLife({ fund: 100, score: 80 }),
        },
      },
    };

    const res = runGovernmentAutoSocialCampaigns(seeded, 5, cfg);
    const alliedCamp = res.pilot.baseStates![alliedId].life!.socialFundCampaign;
    const hostileCamp = res.pilot.baseStates![hostileId].life!.socialFundCampaign;

    expect(alliedCamp?.purpose).toBe('quoc_phong');
    expect(alliedCamp?.by).toBe('government');
    expect(hostileCamp?.purpose).toBe('quoc_phong');
    expect(hostileCamp?.by).toBe('government');
  });
});
