import { describe, expect, it } from 'vitest';
import { getMapNodeById, getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { BaseFaction, BaseRuntimeState, PilotAccount } from '../../types/game';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { getBaseSiege } from '../baseSiege';
import { getEnemyIntelLevel } from '../enemyFaction';
import {
  getEnemyFleetMovesView,
  runDailyFleetCommandForFaction,
  runDailyFleetCommandPass,
} from '../fleetCommand';
import {
  getCapitalSectorIdForFaction,
  orderMove,
  recallFleet,
  setAutoOrders,
  setMissionPct,
  tickFleetsForDayWithEvents,
} from '../fleets';
import { createFreshCampaignState } from '../migration';

function makeSeededRng(seed = 2026): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function setFactions(
  pilot: PilotAccount,
  map: Record<string, BaseFaction>,
  unlockedSectorIds?: string[]
): PilotAccount {
  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  for (const node of getMapNodes()) {
    const faction = map[node.id] ?? nextBaseStates[node.id]?.faction ?? node.initialFaction;
    nextBaseStates[node.id] = {
      ...(nextBaseStates[node.id] ?? {
        faction,
        hp: 100,
        maxHp: 100,
        level: 1,
        garrison: 20,
        unlocked: true,
      }),
      faction,
    };
  }
  return initBaseLife({
    ...pilot,
    baseStates: nextBaseStates,
    ...(unlockedSectorIds ? { unlockedSectorIds } : {}),
  });
}

function setSiegePct(
  pilot: PilotAccount,
  sectorId: string,
  hpPct: number,
  shieldPct: number,
  admin: ReturnType<typeof createFreshCampaignState>['adminConfig']
): PilotAccount {
  const node = getMapNodeById(sectorId)!;
  const bs = pilot.baseStates[sectorId];
  const cur = getBaseSiege(
    bs,
    node.baseType,
    admin.baseSiege,
    admin.baseLife,
    admin.baseTypes,
    node.baseTypeVariant
  );
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        siegeHp: Math.round((cur.maxHp * hpPct) / 100),
        siegeShield: Math.round((cur.maxShield * shieldPct) / 100),
        siegeMaxSnapshot: { hp: cur.maxHp, shield: cur.maxShield },
      },
    },
  };
}

describe('BR-18b: Bộ Tư lệnh fleet command, manual orders, enemy mirror & log', () => {
  it('(a) Phòng thủ chiều sâu + 2 besieged front bases -> 2 auto fleets ordered there as defend, logged with reason', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(101));
    const admin = fresh.adminConfig;

    // Capital iron_citadel + 2 front bases (debris_belt, vanguard_shipyard) allied; rest hostile
    let pilot = setFactions(fresh.pilot, {
      iron_citadel: 'allied',
      debris_belt: 'allied',
      vanguard_shipyard: 'allied',
      border_outpost: 'hostile',
      veridian_colony: 'hostile',
      aegis_relay: 'hostile',
    });

    // Make both front bases besieged (45% avg < 70% threshold)
    pilot = setSiegePct(pilot, 'debris_belt', 45, 45, admin);
    pilot = setSiegePct(pilot, 'vanguard_shipyard', 50, 40, admin);

    // Activate Phòng thủ chiều sâu ('phong_thu_chieu_sau' -> posture 'defend')
    pilot = {
      ...pilot,
      nationPolicies: {
        slots: {
          posture: ['phong_thu_chieu_sau', null],
          domestic: [null, null],
          manualPosture: [true, false],
          manualDomestic: [false, false],
        },
      },
    };

    const after = runDailyFleetCommandForFaction(pilot, 'ally', 10, admin);
    const orderedToFront = after.fleets!.ally.filter(
      (f) =>
        f.role === 'defend' &&
        (f.targetId === 'debris_belt' || f.targetId === 'vanguard_shipyard')
    );
    expect(orderedToFront).toHaveLength(2);
    const targets = new Set(orderedToFront.map((f) => f.targetId));
    expect(targets.has('debris_belt')).toBe(true);
    expect(targets.has('vanguard_shipyard')).toBe(true);

    const autoLogs = (after.fleetLog ?? []).filter((e) => e.kind === 'order_auto');
    expect(autoLogs).toHaveLength(2);
    for (const log of autoLogs) {
      expect(log.textVi).toContain('Bộ Tư lệnh tự điều');
      expect(log.textVi).toContain('Phòng thủ');
      expect(log.textVi).toContain('Phòng thủ chiều sâu');
    }
  });

  it('(b) Tổng tiến công -> an auto fleet goes as assault to our base next to the enemy base at 40%', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(202));
    const admin = fresh.adminConfig;

    // Allied: iron_citadel, debris_belt (adjacent to border_outpost), vanguard_shipyard (adjacent to veridian_colony)
    let pilot = setFactions(fresh.pilot, {
      iron_citadel: 'allied',
      debris_belt: 'allied',
      vanguard_shipyard: 'allied',
      border_outpost: 'hostile',
      veridian_colony: 'hostile',
      aegis_relay: 'hostile',
    });

    // veridian_colony at 40% (weakest adjacent enemy base), border_outpost at 95%
    pilot = setSiegePct(pilot, 'veridian_colony', 40, 40, admin);
    pilot = setSiegePct(pilot, 'border_outpost', 95, 95, admin);

    // Activate Tổng tiến công ('tong_tien_cong' -> posture 'attack')
    pilot = {
      ...pilot,
      nationPolicies: {
        slots: {
          posture: ['tong_tien_cong', null],
          domestic: [null, null],
          manualPosture: [true, false],
          manualDomestic: [false, false],
        },
      },
    };

    const after = runDailyFleetCommandForFaction(pilot, 'ally', 12, admin);
    const assaultFleets = after.fleets!.ally.filter((f) => f.role === 'assault');
    expect(assaultFleets.length).toBeGreaterThanOrEqual(1);
    for (const f of assaultFleets) {
      // Our only allied base adjacent to veridian_colony is vanguard_shipyard
      expect(f.targetId ?? f.locationId).toBe('vanguard_shipyard');
    }

    const attackLogs = (after.fleetLog ?? []).filter(
      (e) => e.kind === 'order_auto' && e.params.reasonKey === 'attack'
    );
    expect(attackLogs.length).toBeGreaterThanOrEqual(1);
    expect(attackLogs[0].textVi).toContain('Tổng tiến công');
  });

  it('(c) Thủ vệ Thủ đô on -> nearest 2 auto fleets recalled to the capital first', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(303));
    const admin = fresh.adminConfig;

    // Allied: iron_citadel (capital), 1-hop (debris_belt, vanguard_shipyard), 2-hop (border_outpost, veridian_colony)
    let pilot = setFactions(fresh.pilot, {
      iron_citadel: 'allied',
      debris_belt: 'allied',
      vanguard_shipyard: 'allied',
      border_outpost: 'allied',
      veridian_colony: 'allied',
      aegis_relay: 'hostile',
    });
    const allyCapital = getCapitalSectorIdForFaction(pilot, 'ally')!;
    expect(allyCapital).toBe('iron_citadel');

    // Place 2 fleets 1 hop away (debris_belt, vanguard_shipyard) and 3 fleets 2 hops away (border_outpost, veridian_colony)
    const fleetPositions = [
      'debris_belt',
      'vanguard_shipyard',
      'border_outpost',
      'veridian_colony',
      'veridian_colony',
    ];
    const nearestTwoIds = new Set([
      pilot.fleets!.ally[0].id,
      pilot.fleets!.ally[1].id,
    ]);

    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f, i) => ({
          ...f,
          status: 'at_base',
          locationId: fleetPositions[i],
          role: 'patrol',
          autoOrders: true,
        })),
      },
      // Turn Thủ vệ Thủ đô ON + active attack posture to confirm Guard has top priority
      nationBuffs: {
        ally: {
          guard: { rank: 1, battleThisMonth: false },
          support: { rank: 0 },
          momentum: { rank: 0, idle: 0, capturedThisMonth: false },
        },
        enemy: {
          guard: { rank: 0, battleThisMonth: false },
          support: { rank: 0 },
          momentum: { rank: 0, idle: 0, capturedThisMonth: false },
        },
      },
      nationPolicies: {
        slots: {
          posture: ['tong_tien_cong', null],
          domestic: [null, null],
          manualPosture: [true, false],
          manualDomestic: [false, false],
        },
      },
    };

    const after = runDailyFleetCommandForFaction(pilot, 'ally', 15, admin);
    const guardRecalled = after.fleets!.ally.filter(
      (f) => f.targetId === allyCapital && f.role === 'defend'
    );
    expect(guardRecalled).toHaveLength(2);
    for (const f of guardRecalled) {
      expect(nearestTwoIds.has(f.id)).toBe(true);
    }

    const guardLogs = (after.fleetLog ?? []).filter(
      (e) => e.kind === 'order_auto' && e.params.reasonKey === 'capital_guard'
    );
    expect(guardLogs).toHaveLength(2);
    expect(guardLogs[0].textVi).toContain('Thủ vệ Thủ đô');
  });

  it('(d) a chỉ huy order turns that fleet autoOrders off and daily pass never moves it until turned back on', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(404));
    const admin = fresh.adminConfig;

    let pilot = setFactions(fresh.pilot, {
      iron_citadel: 'allied',
      debris_belt: 'allied',
      vanguard_shipyard: 'allied',
      border_outpost: 'hostile',
      veridian_colony: 'hostile',
      aegis_relay: 'hostile',
    });
    pilot = setSiegePct(pilot, 'border_outpost', 40, 40, admin);
    pilot = setSiegePct(pilot, 'veridian_colony', 95, 95, admin);

    const allyCapital = getCapitalSectorIdForFaction(pilot, 'ally')!;
    const fleet = pilot.fleets!.ally[0];

    // Manual move order -> sets autoOrders false & logs order_cmd
    const moved = orderMove(
      pilot,
      fleet.id,
      'vanguard_shipyard',
      'patrol',
      10,
      admin.fleets
    );
    expect(moved.ok).toBe(true);
    expect(moved.fleet?.autoOrders).toBe(false);
    expect(
      (moved.pilot.fleetLog ?? []).some(
        (e) =>
          e.kind === 'order_cmd' &&
          e.fleetId === fleet.id &&
          e.textVi?.includes('Lệnh chỉ huy:')
      )
    ).toBe(true);

    // Let fleet arrive at vanguard_shipyard
    const arrivedRes = tickFleetsForDayWithEvents(
      moved.pilot,
      moved.fleet!.etaDay!,
      admin
    );
    pilot = arrivedRes.pilot;
    expect(pilot.fleets!.ally.find((f) => f.id === fleet.id)?.status).toBe('at_base');
    expect(
      (pilot.fleetLog ?? []).some(
        (e) => e.kind === 'arrive' && e.fleetId === fleet.id
      )
    ).toBe(true);

    // Setting change (missionPct) logs order_cmd too
    const pctRes = setMissionPct(pilot, fleet.id, { defend: 80 }, 15, admin.fleets);
    pilot = pctRes.pilot;
    expect(
      (pilot.fleetLog ?? []).some(
        (e) => e.kind === 'order_cmd' && e.params.action === 'mission_pct'
      )
    ).toBe(true);

    // Activate Tổng tiến công -> daily pass must NOT move fleet while autoOrders is false
    pilot = {
      ...pilot,
      nationPolicies: {
        slots: {
          posture: ['tong_tien_cong', null],
          domestic: [null, null],
          manualPosture: [true, false],
          manualDomestic: [false, false],
        },
      },
    };
    const afterBlocked = runDailyFleetCommandForFaction(pilot, 'ally', 16, admin);
    const stillManual = afterBlocked.fleets!.ally.find((f) => f.id === fleet.id)!;
    expect(stillManual.autoOrders).toBe(false);
    expect(stillManual.status).toBe('at_base');
    expect(stillManual.locationId).toBe('vanguard_shipyard');
    expect(stillManual.role).toBe('patrol');

    // Re-enable autoOrders -> daily pass now moves it to debris_belt as assault
    const reEnabled = setAutoOrders(afterBlocked, fleet.id, true).pilot;
    const afterEnabled = runDailyFleetCommandForFaction(reEnabled, 'ally', 17, admin);
    const nowAuto = afterEnabled.fleets!.ally.find((f) => f.id === fleet.id)!;
    expect(nowAuto.autoOrders).toBe(true);
    expect(nowAuto.role).toBe('assault');
    expect(nowAuto.targetId).toBe('debris_belt');

    // Manual recallFleet on another fleet sets autoOrders false & heads to capital as reserve
    const fleet2 = afterEnabled.fleets!.ally[1];
    const stationed2: PilotAccount = {
      ...afterEnabled,
      fleets: {
        ...afterEnabled.fleets!,
        ally: afterEnabled.fleets!.ally.map((f) =>
          f.id === fleet2.id
            ? {
                ...f,
                status: 'at_base',
                locationId: 'vanguard_shipyard',
                targetId: undefined,
                etaDay: undefined,
                autoOrders: true,
              }
            : f
        ),
      },
    };
    const recalled = recallFleet(stationed2, fleet2.id, 18, admin.fleets);
    expect(recalled.ok).toBe(true);
    expect(recalled.fleet?.autoOrders).toBe(false);
    expect(recalled.fleet?.targetId).toBe(allyCapital);
    expect(recalled.fleet?.role).toBe('reserve');
  });

  it('(e) enemy mirror & enemy fleet arrival news only when intel >= 1 + intel-gated moving view', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(505));
    const admin = fresh.adminConfig;

    // Only aegis_relay is allied (unlocked=['aegis_relay']); border_outpost is adjacent (intel 2),
    // while debris_belt is 2 hops away (not visible -> intel 0)
    let pilot = setFactions(
      fresh.pilot,
      {
        aegis_relay: 'allied',
        border_outpost: 'hostile',
        veridian_colony: 'hostile',
        debris_belt: 'hostile',
        vanguard_shipyard: 'hostile',
        iron_citadel: 'hostile',
      },
      ['aegis_relay']
    );
    const enemyCapital = getCapitalSectorIdForFaction(pilot, 'enemy')!;
    expect(enemyCapital).toBe('iron_citadel');
    expect(getEnemyIntelLevel(pilot, 'debris_belt')).toBe(0);
    expect(getEnemyIntelLevel(pilot, 'border_outpost')).toBeGreaterThanOrEqual(2);

    // Enemy mirror moves Void fleets when enemy has 'tong_tien_cong' posture
    const enemyMirrorPilot: PilotAccount = {
      ...pilot,
      enemyFaction: {
        ...pilot.enemyFaction!,
        name: 'Đế chế Void',
        policies: {
          posture: ['tong_tien_cong', null],
          domestic: [null, null],
        },
      },
    };
    const afterMirror = runDailyFleetCommandPass(enemyMirrorPilot, 10, admin);
    expect(afterMirror.fleets!.enemy.some((f) => f.role === 'assault')).toBe(true);

    // Prepare 2 moving enemy fleets: ef0 -> debris_belt (intel 0), ef1 -> border_outpost (intel 2)
    const ef0 = pilot.fleets!.enemy[0];
    const ef1 = pilot.fleets!.enemy[1];
    pilot = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 10 },
      enemyFaction: {
        ...pilot.enemyFaction!,
        name: 'Đế chế Void',
      },
      fleets: {
        ...pilot.fleets!,
        enemy: pilot.fleets!.enemy.map((f) => {
          if (f.id === ef0.id) {
            return {
              ...f,
              status: 'moving',
              locationId: enemyCapital,
              targetId: 'debris_belt',
              etaDay: 15,
              role: 'defend',
            };
          }
          if (f.id === ef1.id) {
            return {
              ...f,
              status: 'moving',
              locationId: enemyCapital,
              targetId: 'border_outpost',
              etaDay: 15,
              role: 'assault',
            };
          }
          return f;
        }),
      },
    };

    // Moving view before arrival: intel 0 hidden; intel 2+ shows name + ETA
    const movesBefore = getEnemyFleetMovesView(pilot, 'vi');
    expect(movesBefore.some((m) => m.fleetId === ef0.id)).toBe(false);
    const ef1Move = movesBefore.find((m) => m.fleetId === ef1.id)!;
    expect(ef1Move).toBeTruthy();
    expect(ef1Move.known).toBe(true);
    expect(ef1Move.fleetName).toBe(ef1.name);
    expect(ef1Move.etaDay).toBe(15);
    expect(ef1Move.text).toContain(ef1.name);
    expect(ef1Move.text).toContain('còn 5 ngày');

    // Make debris_belt visible only (intel 1) -> view shows "hạm đội không rõ → <căn cứ>"
    const intel1Pilot: PilotAccount = {
      ...pilot,
      unlockedSectorIds: ['aegis_relay', 'debris_belt'],
    };
    expect(getEnemyIntelLevel(intel1Pilot, 'debris_belt')).toBe(1);
    const movesIntel1 = getEnemyFleetMovesView(intel1Pilot, 'vi');
    const ef0Move = movesIntel1.find((m) => m.fleetId === ef0.id)!;
    expect(ef0Move).toBeTruthy();
    expect(ef0Move.known).toBe(false);
    expect(ef0Move.fleetName).toBeNull();
    expect(ef0Move.etaDay).toBeNull();
    expect(ef0Move.text).toContain('hạm đội không rõ →');

    // Arrive on day 15 on original pilot (debris_belt intel 0 -> no news; border_outpost intel 2 -> news emitted)
    const arrival = tickFleetsForDayWithEvents(pilot, 15, admin);
    const fleetNews = arrival.news.filter((n) => n.kind === 'fleet');
    expect(fleetNews).toHaveLength(1);
    expect(fleetNews[0].sectorId).toBe('border_outpost');

    const formatted = formatWorldNewsParts(fleetNews[0], {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(formatted.bodyText).toContain('Đế chế Void tăng viện tới');
  });
});
