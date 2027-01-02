import {
  formatRaidMkRoman,
  RAID_ROW_LABEL_VI,
  sanitizeRaidsConfig,
} from '../data/raids';
import { getSkillById } from '../data/skills';
import type {
  AdminConfig,
  BattleEvent,
  BattleRaidState,
  BattleRaidTelegraph,
  BattleState,
  CombatLogEntry,
  CombatFxEvent,
  CombatFxKind,
  CombatRow,
  CombatUnit,
  FloatingPopup,
  RaidModeId,
  RaidsConfig,
} from '../types/game';
import {
  chooseAiDecision,
  resolveMultiStepTurn,
  resolveUnitAction,
} from './combat';
import { buildCombatUnit } from './combatStats';
import { applyDamageToUnit } from './combatTargeting';
import { nextId } from './combatUtil';
import { assignFormationColumns } from './formation';
import { generateNpcAllocations } from './stats';

export const KEMETE_PHASE1_LINE =
  'Phát hiện kẻ xâm nhập. Bắt đầu thanh lọc.';
export const KEMETE_PHASE2_LINE =
  'Năng lượng không đủ. Đang tìm nguồn mới.';
export const KEMETE_PHASE3_LINE =
  'Lịch trình: va chạm. Không thể hủy.';

/** Same multiplier as a basic attack in combat.ts. Raid scripts must use it: "one normal attack" = ATK x 2.15. */
export const RAID_BASIC_ATTACK_MULT = 2.15;
/** Kemete's shield break arms again only after the shield climbs above this share of max shield. */
const SHIELD_BREAK_REARM_RATIO = 0.1;

const ROW_ORDER: readonly CombatRow[] = ['front', 'middle', 'back'];

export function scaleRaidEnemyStats(
  unit: CombatUnit,
  gearHpMult: number,
  gearAtkMult: number
): CombatUnit {
  const nextMaxHp = Math.max(1, Math.round(unit.derived.maxHp * gearHpMult));
  const nextMaxShield = Math.max(
    0,
    Math.round(unit.derived.maxShield * gearHpMult)
  );
  const nextAtk = Math.max(1, Math.round(unit.derived.attackPower * gearAtkMult));
  return {
    ...unit,
    hp: nextMaxHp,
    shield: nextMaxShield,
    derived: {
      ...unit.derived,
      maxHp: nextMaxHp,
      maxShield: nextMaxShield,
      attackPower: nextAtk,
    },
  };
}

export function buildRaidDroneUnit(params: {
  id: string;
  name: string;
  level: number;
  row: CombatRow;
  raidRole: 'drone' | 'drain_drone' | 'guard_drone';
  raidPassive?: boolean;
  mode: RaidModeId;
  raidsCfg: RaidsConfig;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
}): CombatUnit {
  const modeCfg = params.raidsCfg.kemete.modes[params.mode];
  const base = buildCombatUnit({
    id: params.id,
    name: params.name,
    callsign: params.name,
    side: 'enemy',
    row: params.row,
    isPlayer: false,
    classId: 'interceptor',
    archetype: 'drone',
    isBoss: false,
    level: Math.max(1, Math.floor(params.level)),
    allocatedPoints: generateNpcAllocations(
      'interceptor',
      Math.max(1, Math.floor(params.level)),
      params.rng ?? Math.random
    ),
    adminConfig: params.adminConfig,
  });
  const scaled = scaleRaidEnemyStats(
    base,
    modeCfg.gearHpMult,
    modeCfg.gearAtkMult
  );
  return {
    ...scaled,
    raidRole: params.raidRole,
    ...(params.raidPassive ? { raidPassive: true } : {}),
  };
}

/**
 * ITEM 6 — Builds KEMETE MK-<roman> boss unit.
 * Normal boss build (gunship/siege/isBoss) -> linear player level 10..40 mults ->
 * mode bossHpShieldMult & bossAtkMult -> gearHpMult & gearAtkMult applied LAST.
 */
export function buildKemeteBossUnit(params: {
  mk: number;
  mode: RaidModeId;
  playerLevel: number;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
}): CombatUnit {
  const raidsCfg = sanitizeRaidsConfig(params.adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[params.mode];
  const safeMk = Math.max(1, Math.floor(params.mk));
  const safePlayerLevel = Math.max(1, Math.floor(params.playerLevel));
  const bossLevel = Math.max(
    1,
    safePlayerLevel + (safeMk - 1) * raidsCfg.mkLevelStep
  );
  const roman = formatRaidMkRoman(safeMk);
  const bossName = `KEMETE MK-${roman}`;

  const base = buildCombatUnit({
    id: nextId('raid_kemete'),
    name: bossName,
    callsign: bossName,
    side: 'enemy',
    row: 'back',
    isPlayer: false,
    classId: 'siege',
    archetype: 'gunship',
    isBoss: true,
    level: bossLevel,
    allocatedPoints: generateNpcAllocations(
      'siege',
      bossLevel,
      params.rng ?? Math.random
    ),
    adminConfig: params.adminConfig,
  });

  // Linear on player's GEAR level 10 -> 40 (clamped)
  const clampedLv = Math.max(10, Math.min(40, safePlayerLevel));
  const t = (clampedLv - 10) / 30;
  const hpLinear = 1.8 + t * (3.0 - 1.8);
  const atkLinear = 1.62 + t * (3.24 - 1.62);
  const shieldLinear = 2.5;
  const defLinear = 0.3;

  const afterKemeteAndMode: CombatUnit = {
    ...base,
    derived: {
      ...base.derived,
      maxHp: Math.max(
        1,
        Math.round(base.derived.maxHp * hpLinear * modeCfg.bossHpShieldMult)
      ),
      maxShield: Math.max(
        0,
        Math.round(
          base.derived.maxShield * shieldLinear * modeCfg.bossHpShieldMult
        )
      ),
      attackPower: Math.max(
        1,
        Math.round(base.derived.attackPower * atkLinear * modeCfg.bossAtkMult)
      ),
      defenseRating: Math.max(0, Math.round(base.derived.defenseRating * defLinear)),
    },
  };

  const finalUnit = scaleRaidEnemyStats(
    afterKemeteAndMode,
    modeCfg.gearHpMult,
    modeCfg.gearAtkMult
  );

  return {
    ...finalUnit,
    pinnedRearRow: true,
    raidRole: 'kemete',
    raidDotMult: raidsCfg.bossDotPct / 100,
    raidActsPerRound: modeCfg.bossActsPerRound,
    raidActionCounter: 0,
    raidKemeteSelfRepairUsed: false,
    raidFirewallActive: false,
    raidBrokenActive: false,
  };
}

function getLivingAllyRows(units: CombatUnit[]): CombatRow[] {
  const rows: CombatRow[] = [];
  for (const r of ROW_ORDER) {
    if (units.some((u) => u.side === 'ally' && u.alive && u.row === r)) {
      rows.push(r);
    }
  }
  return rows;
}

function pickRandomRows(
  rows: CombatRow[],
  count: number,
  rng: () => number
): CombatRow[] {
  const pool = [...rows];
  const picked: CombatRow[] = [];
  while (pool.length > 0 && picked.length < count) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

function rowNames(rows: readonly CombatRow[]): string {
  return rows.map((r) => RAID_ROW_LABEL_VI[r]).join(', ');
}

/** Shot effect of a raid skill on many targets, same shape as a normal multi-target skill. */
function makeRaidFx(
  units: CombatUnit[],
  actorId: string,
  targetIds: readonly string[],
  kind: CombatFxKind
): CombatFxEvent[] {
  const ids = [...new Set(targetIds)];
  if (ids.length === 0) return [];
  const actor = units.find((u) => u.id === actorId);
  const fromSide = actor?.side ?? 'enemy';
  const sameSide = units.filter((u) => u.side === fromSide);
  const otherSide = units.filter((u) => u.side !== fromSide);
  return [
    {
      id: nextId('fx'),
      kind,
      fromSide,
      fromSlotIndex: Math.max(
        0,
        sameSide.findIndex((u) => u.id === actorId)
      ),
      fromUnitId: actorId,
      toSide: fromSide === 'ally' ? 'enemy' : 'ally',
      toSlotIndices: ids.map((id) =>
        Math.max(
          0,
          otherSide.findIndex((u) => u.id === id)
        )
      ),
      toUnitIds: ids,
      accentHex: '#F97316',
    },
  ];
}

export interface RaidTelegraphView {
  source: BattleRaidTelegraph['source'];
  rows: CombatRow[];
  round: number;
  labelVi: string;
  labelEn: string;
}

/** Every active row warning of a raid battle (belt cannon, KEMETE laser, all SENTINEL-4 sweeps). */
export function getRaidTelegraphs(
  battle: Pick<BattleState, 'raid'>
): RaidTelegraphView[] {
  const raid = battle.raid;
  if (!raid) return [];
  return [
    ...(raid.telegraph ? [raid.telegraph] : []),
    ...Object.values(raid.sentinelTelegraphs ?? {}),
  ].map((tg) => ({
    source: tg.source,
    rows: tg.rows ?? [tg.row],
    round: tg.round,
    labelVi: tg.labelVi ?? '',
    labelEn: tg.labelEn ?? '',
  }));
}

function makeRaidLog(
  round: number,
  actorName: string,
  text: string,
  actorSide: 'ally' | 'enemy' | undefined = 'enemy',
  tag: CombatLogEntry['tag'] = 'SKILL'
): CombatLogEntry {
  return {
    id: nextId('log'),
    round,
    actorName,
    ...(actorSide ? { actorSide } : {}),
    tag,
    templateKey: 'log.raidEvent',
    params: { text },
  };
}

export interface RaidPostActionResult {
  units: CombatUnit[];
  raid: BattleRaidState;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
  events: BattleEvent[];
  spawnedUnits: CombatUnit[];
}

/**
 * Checks post-action raid state transitions:
 * - Stage 2 Sentinel 50% HP "Dựng Lá Chắn" (once per sentinel)
 * - Stage 3 Kemete Shield Break (ITEM 7: cancel laser telegraph, skip next action, +50% dmg until end of next round)
 * - Stage 3 Kemete Phase 2 (<=70% HP: shield full + drain drones + line)
 * - Stage 3 Kemete Phase 3 (<35% HP: shield 0 + ATK +30% + countdown + MK III Gọi Cảnh Vệ + line)
 * - Stage 3 Kemete MK II Tự Sửa Chữa (<=15% HP once: +10% maxHp)
 */
export function applyRaidPostActionChecks(
  battle: BattleState,
  prevUnits: CombatUnit[],
  nextUnits: CombatUnit[],
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random
): RaidPostActionResult {
  const raid = battle.raid;
  if (!raid) {
    return {
      units: nextUnits,
      raid: battle.raid!,
      logs: [],
      popups: [],
      events: [],
      spawnedUnits: [],
    };
  }

  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[raid.mode];
  let units = nextUnits.map((u) => ({ ...u }));
  let nextRaid: BattleRaidState = {
    ...raid,
    sentinelTelegraphs: raid.sentinelTelegraphs
      ? { ...raid.sentinelTelegraphs }
      : undefined,
  };
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  const events: BattleEvent[] = [];
  const spawnedUnits: CombatUnit[] = [];

  // Stage 2: Sentinel "Dựng Lá Chắn" once at <= 50% HP
  if (raid.stage === 2) {
    units = units.map((u) => {
      if (
        u.side === 'enemy' &&
        u.alive &&
        u.raidRole === 'sentinel' &&
        !u.raidSentinelShieldUsed &&
        u.derived.maxHp > 0 &&
        u.hp / u.derived.maxHp <= 0.5
      ) {
        popups.push({
          id: nextId('pop'),
          unitId: u.id,
          text: 'DỰNG LÁ CHẮN',
          tone: 'shield',
        });
        logs.push(
          makeRaidLog(
            battle.round,
            u.name,
            `${u.name} kích hoạt Dựng Lá Chắn — hồi đầy lá chắn!`
          )
        );
        return {
          ...u,
          shield: u.derived.maxShield,
          raidSentinelShieldUsed: true,
        };
      }
      return u;
    });
  }

  // Stage 3: Kemete checks
  if (raid.stage === 3) {
    const kemeteIdx = units.findIndex(
      (u) => u.side === 'enemy' && u.raidRole === 'kemete'
    );
    if (kemeteIdx >= 0) {
      let kemete = units[kemeteIdx];
      const prevKemete = prevUnits.find((u) => u.id === kemete.id);

      if (kemete.alive && kemete.hp > 0) {
        const curPhase = nextRaid.kemetePhase ?? 1;

        // ITEM 7: Shield Break when shield drops from > 0 to 0 (phases 1 & 2)
        if (
          curPhase !== 3 &&
          nextRaid.kemeteShieldBreakArmed !== false &&
          prevKemete &&
          prevKemete.shield > 0 &&
          kemete.shield === 0
        ) {
          nextRaid.kemeteSkipNextAction = true;
          nextRaid.kemeteShieldBreakArmed = false;
          nextRaid.kemeteBrokenUntilRound = battle.round + 1;
          if (nextRaid.telegraph?.source === 'kemete_laser') {
            nextRaid.telegraph = null;
          }
          kemete = { ...kemete, raidBrokenActive: true };
          popups.push({
            id: nextId('pop'),
            unitId: kemete.id,
            text: 'PHÁ KHIÊN!',
            tone: 'status',
          });
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name} bị phá khiên! Mất lượt kế tiếp, hủy đòn đã báo và nhận +50% sát thương đến hết vòng sau.`,
              'enemy',
              'SHIELD'
            )
          );
        }

        const hpRatio =
          kemete.derived.maxHp > 0 ? kemete.hp / kemete.derived.maxHp : 0;
        const playerUnit = units.find((u) => u.side === 'ally' && u.isPlayer);
        const playerLevel = playerUnit?.level ?? kemete.level;
        const mobLevel = Math.max(
          1,
          playerLevel +
            (raid.mk - 1) * raidsCfg.mkLevelStep +
            raidsCfg.mobLevelOffset
        );

        // Phase 1 -> Phase 2 (<= 70% HP)
        if ((nextRaid.kemetePhase ?? 1) === 1 && hpRatio <= 0.7) {
          nextRaid.kemetePhase = 2;
          nextRaid.kemeteFirewallRoundsLeft = 0;
          nextRaid.kemeteLastLine = KEMETE_PHASE2_LINE;
          kemete = {
            ...kemete,
            shield: kemete.derived.maxShield,
            raidFirewallActive: false,
          };
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name}: "${KEMETE_PHASE2_LINE}"`
            )
          );
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name} kích hoạt Nạp Khẩn Cấp (hồi đầy khiên) và triển khai ${modeCfg.drainDrones} Drone Hút Năng Lượng!`
            )
          );
          popups.push({
            id: nextId('pop'),
            unitId: kemete.id,
            text: 'NẠP KHẨN CẤP',
            tone: 'shield',
          });

          for (let i = 0; i < modeCfg.drainDrones; i++) {
            const drone = buildRaidDroneUnit({
              id: nextId('raid_drain'),
              name: `Drone Hút Năng Lượng #${i + 1}`,
              level: mobLevel,
              row: i % 2 === 0 ? 'front' : 'middle',
              raidRole: 'drain_drone',
              raidPassive: true,
              mode: raid.mode,
              raidsCfg,
              adminConfig,
            });
            spawnedUnits.push(drone);
          }
        }

        // Phase 2 (or 1) -> Phase 3 (< 35% HP)
        if ((nextRaid.kemetePhase ?? 1) < 3 && hpRatio < 0.35) {
          nextRaid.kemetePhase = 3;
          nextRaid.kemeteFirewallRoundsLeft = 0;
          nextRaid.kemeteCountdown = raidsCfg.countdownRounds;
          nextRaid.kemeteLastLine = KEMETE_PHASE3_LINE;
          const boostedAtk = Math.round(kemete.derived.attackPower * 1.3);
          kemete = {
            ...kemete,
            shield: 0,
            raidFirewallActive: false,
            derived: {
              ...kemete.derived,
              maxShield: 0,
              attackPower: boostedAtk,
            },
          };
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name}: "${KEMETE_PHASE3_LINE}"`
            )
          );
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name} bước vào Giai đoạn 3! Khiên về 0, ATK +30%, đếm ngược va chạm: ${raidsCfg.countdownRounds} vòng.`
            )
          );
          popups.push({
            id: nextId('pop'),
            unitId: kemete.id,
            text: 'GIAI ĐOẠN 3',
            tone: 'buff',
          });

          // ITEM 9 MK III+: Gọi Cảnh Vệ — spawn P active drones
          if (raid.mk >= 3) {
            const count = Math.max(1, raid.parties);
            for (let i = 0; i < count; i++) {
              const guard = buildRaidDroneUnit({
                id: nextId('raid_guard'),
                name: `Drone Cảnh Vệ #${i + 1}`,
                level: mobLevel,
                row: 'front',
                raidRole: 'guard_drone',
                raidPassive: false,
                mode: raid.mode,
                raidsCfg,
                adminConfig,
              });
              spawnedUnits.push(guard);
            }
            logs.push(
              makeRaidLog(
                battle.round,
                kemete.name,
                `${kemete.name} kích hoạt Gọi Cảnh Vệ — triệu hồi ${count} Drone chiến đấu!`
              )
            );
          }
        }

        // ITEM 9 MK II+: Tự Sửa Chữa once at <= 15% HP
        if (
          raid.mk >= 2 &&
          !kemete.raidKemeteSelfRepairUsed &&
          kemete.derived.maxHp > 0 &&
          kemete.hp / kemete.derived.maxHp <= 0.15
        ) {
          const healAmt = Math.max(1, Math.round(kemete.derived.maxHp * 0.1));
          const healedHp = Math.min(kemete.derived.maxHp, kemete.hp + healAmt);
          kemete = {
            ...kemete,
            hp: healedHp,
            raidKemeteSelfRepairUsed: true,
          };
          popups.push({
            id: nextId('pop'),
            unitId: kemete.id,
            text: `+${healAmt} HP`,
            tone: 'heal',
          });
          logs.push(
            makeRaidLog(
              battle.round,
              kemete.name,
              `${kemete.name} kích hoạt Tự Sửa Chữa (+${healAmt} HP)!`
            )
          );
        }

        if (kemete.shield > kemete.derived.maxShield * SHIELD_BREAK_REARM_RATIO) {
          nextRaid.kemeteShieldBreakArmed = true;
        }
        units[kemeteIdx] = kemete;
      }
    }
  }

  if (spawnedUnits.length > 0) {
    const allies = units.filter((u) => u.side === 'ally');
    const enemies = assignFormationColumns([
      ...units.filter((u) => u.side === 'enemy'),
      ...spawnedUnits,
    ]);
    units = [...allies, ...enemies];
  }

  void rng;
  return { units, raid: nextRaid, logs, popups, events, spawnedUnits };
}

export interface RaidRoundStartResult {
  units: CombatUnit[];
  raid: BattleRaidState;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
  events: BattleEvent[];
  crashLost: boolean;
}

/**
 * Sets Stage 1 Round 1 initial telegraph if round 2 is a Belt Cannon round.
 */
export function initRaidStage1Telegraph(
  units: CombatUnit[],
  raid: BattleRaidState,
  raidsCfg: RaidsConfig,
  rng: () => number = Math.random
): { raid: BattleRaidState; logs: CombatLogEntry[] } {
  if (raid.stage !== 1) return { raid, logs: [] };
  const every = Math.max(1, raidsCfg.beltEveryRounds);
  if ((1 + 1) % every !== 0) return { raid, logs: [] };
  const livingRows = getLivingAllyRows(units);
  if (livingRows.length === 0) return { raid, logs: [] };
  const row = livingRows[Math.floor(rng() * livingRows.length)];
  const telegraph: BattleRaidTelegraph = {
    source: 'belt',
    row,
    rows: [row],
    round: 2,
    labelVi: 'Pháo Vành Đai',
    labelEn: 'Belt Cannon',
  };
  return {
    raid: { ...raid, telegraph },
    logs: [
      makeRaidLog(
        1,
        'Pháo Vành Đai',
        `Cảnh báo: Pháo Vành Đai đang khóa ${RAID_ROW_LABEL_VI[row]} — sẽ khai hỏa ở vòng 2!`,
        'enemy',
        'SYSTEM'
      ),
    ],
  };
}

/**
 * Runs at the start of every new round (`nextRound >= 2`) in a raid battle.
 */
export function onRaidRoundStart(
  battle: BattleState,
  nextRound: number,
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random
): RaidRoundStartResult {
  const raid = battle.raid;
  if (!raid) {
    return {
      units: battle.units,
      raid: battle.raid!,
      logs: [],
      popups: [],
      events: [],
      crashLost: false,
    };
  }

  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[raid.mode];
  let units = battle.units.map((u) => ({ ...u }));
  let nextRaid: BattleRaidState = { ...raid };
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  const events: BattleEvent[] = [];
  let crashLost = false;

  // Tick MK IV raidSkillLock durations on allies
  units = units.map((u) => {
    if (!u.raidSkillLock) return u;
    const rem = u.raidSkillLock.roundsLeft - 1;
    return {
      ...u,
      raidSkillLock: rem > 0 ? { ...u.raidSkillLock, roundsLeft: rem } : null,
    };
  });

  // Stage 1: Belt Cannon ("Pháo Vành Đai")
  if (raid.stage === 1) {
    const every = Math.max(1, raidsCfg.beltEveryRounds);
    if (nextRound % every === 0) {
      const livingRows = getLivingAllyRows(units);
      const teleRow =
        nextRaid.telegraph?.source === 'belt' ? nextRaid.telegraph.row : null;
      const targetRow =
        teleRow && livingRows.includes(teleRow)
          ? teleRow
          : livingRows.length > 0
          ? livingRows[Math.floor(rng() * livingRows.length)]
          : null;
      nextRaid.telegraph = null;

      if (targetRow) {
        let hitCount = 0;
        units = units.map((u) => {
          if (u.side !== 'ally' || !u.alive || u.row !== targetRow) return u;
          hitCount += 1;
          const totalPool = u.derived.maxHp + u.derived.maxShield;
          const rawDmg = Math.max(
            1,
            Math.round((totalPool * modeCfg.beltPct) / 100)
          );
          const shieldLost = Math.min(u.shield, rawDmg);
          const remAfterShield = Math.max(0, rawDmg - shieldLost);
          const nextShield = u.shield - shieldLost;
          // NEVER drops below 1 HP (belt gun never kills)
          const nextHp = Math.max(1, u.hp - remAfterShield);
          const hullLost = u.hp - nextHp;

          popups.push({
            id: nextId('pop'),
            unitId: u.id,
            text:
              hullLost > 0
                ? `-${shieldLost + hullLost}`
                : `SHD -${shieldLost}`,
            tone: hullLost > 0 ? 'damage' : 'shield',
          });
          events.push({
            id: nextId('ev'),
            round: nextRound,
            turn: 0,
            actorId: 'raid_belt_cannon',
            targetId: u.id,
            type: 'damage',
            amount: shieldLost + hullLost,
            shieldAbsorbed: shieldLost,
            hpDamage: hullLost,
          });
          return {
            ...u,
            shield: nextShield,
            hp: nextHp,
            alive: true,
            animState: 'hit',
          };
        });
        if (hitCount > 0) {
          logs.push(
            makeRaidLog(
              nextRound,
              'Pháo Vành Đai',
              `Pháo Vành Đai khai hỏa vào ${RAID_ROW_LABEL_VI[targetRow]} (${modeCfg.beltPct}% tổng HP+Khiên, không kết liễu)!`,
              'enemy',
              'ATTACK'
            )
          );
        }
      }
    }

    // Announce 1 round before next Belt Cannon shot
    if ((nextRound + 1) % every === 0) {
      const livingRows = getLivingAllyRows(units);
      if (livingRows.length > 0) {
        const row = livingRows[Math.floor(rng() * livingRows.length)];
        nextRaid.telegraph = {
          source: 'belt',
          row,
          rows: [row],
          round: nextRound + 1,
          labelVi: 'Pháo Vành Đai',
          labelEn: 'Belt Cannon',
        };
        logs.push(
          makeRaidLog(
            nextRound,
            'Pháo Vành Đai',
            `Cảnh báo: Pháo Vành Đai đang khóa ${RAID_ROW_LABEL_VI[row]} — sẽ khai hỏa ở vòng ${nextRound + 1}!`,
            'enemy',
            'SYSTEM'
          )
        );
      }
    }
  }

  // Stage 3: Kemete round-start effects
  if (raid.stage === 3) {
    // Tick Firewall & Broken flags
    const nextFw = Math.max(0, (nextRaid.kemeteFirewallRoundsLeft ?? 0) - 1);
    nextRaid.kemeteFirewallRoundsLeft = nextFw;
    const stillBroken =
      typeof nextRaid.kemeteBrokenUntilRound === 'number' &&
      nextRound <= nextRaid.kemeteBrokenUntilRound;
    if (!stillBroken) {
      nextRaid.kemeteBrokenUntilRound = null;
    }

    const kemeteIdx = units.findIndex(
      (u) => u.side === 'enemy' && u.raidRole === 'kemete' && u.alive
    );
    if (kemeteIdx >= 0) {
      let kemete = {
        ...units[kemeteIdx],
        raidFirewallActive: nextFw > 0,
        raidBrokenActive: stillBroken,
      };

      // Living drain drones restore drainPctEach % of Kemete's maxShield
      const livingDrains = units.filter(
        (u) => u.side === 'enemy' && u.alive && u.raidRole === 'drain_drone'
      );
      if (
        livingDrains.length > 0 &&
        (nextRaid.kemetePhase ?? 1) !== 3 &&
        kemete.derived.maxShield > 0
      ) {
        const totalPct = livingDrains.length * modeCfg.drainPctEach;
        const restore = Math.round((kemete.derived.maxShield * totalPct) / 100);
        if (restore > 0) {
          const nextShd = Math.min(
            kemete.derived.maxShield,
            kemete.shield + restore
          );
          const actual = nextShd - kemete.shield;
          kemete = { ...kemete, shield: nextShd };
          if (actual > 0) {
            popups.push({
              id: nextId('pop'),
              unitId: kemete.id,
              text: `+${actual} SHD`,
              tone: 'shield',
            });
            logs.push(
              makeRaidLog(
                nextRound,
                'Drone Hút Năng Lượng',
                `${livingDrains.length} Drone Hút Năng Lượng nạp +${actual} khiên cho ${kemete.name}!`,
                'enemy',
                'SHIELD'
              )
            );
          }
        }
      }

      units[kemeteIdx] = kemete;

      // Phase 3 countdown
      if (
        nextRaid.kemetePhase === 3 &&
        typeof nextRaid.kemeteCountdown === 'number'
      ) {
        const rem = Math.max(0, nextRaid.kemeteCountdown - 1);
        nextRaid.kemeteCountdown = rem;
        if (rem <= 0) {
          nextRaid.lossReason = 'raid_crash';
          crashLost = true;
          logs.push(
            makeRaidLog(
              nextRound,
              kemete.name,
              `${kemete.name} đã va chạm vào hành tinh! Nhiệm vụ thất bại.`,
              'enemy',
              'SYSTEM'
            )
          );
        } else {
          logs.push(
            makeRaidLog(
              nextRound,
              kemete.name,
              `Đếm ngược va chạm của ${kemete.name}: còn ${rem} vòng!`,
              'enemy',
              'SYSTEM'
            )
          );
        }
      }
    }
  }

  return { units, raid: nextRaid, logs, popups, events, crashLost };
}

/** Start-of-turn ticks of a scripted raid boss (regen, burn, DoT, status durations, stun). */
function runRaidTurnStartTicks(
  units: CombatUnit[],
  actorId: string,
  round: number,
  adminConfig: Partial<AdminConfig> | undefined,
  rng: () => number,
  logs: CombatLogEntry[],
  popups: FloatingPopup[],
  events: BattleEvent[]
): { units: CombatUnit[]; canAct: boolean } {
  const res = resolveUnitAction(
    units,
    actorId,
    'defend',
    null,
    round,
    adminConfig,
    rng,
    undefined,
    undefined,
    { startTicksOnly: true }
  );
  logs.push(...res.logEntries);
  popups.push(...res.popups);
  events.push(...res.events);
  const actor = res.updatedUnits.find((u) => u.id === actorId);
  return {
    units: res.updatedUnits,
    canAct:
      Boolean(actor?.alive) && !res.events.some((e) => e.type === 'stunned'),
  };
}

/** One normal AI turn (attack or skill) of a raid boss; ticks already ran. */
function runRaidNormalAiAction(
  units: CombatUnit[],
  actorId: string,
  round: number,
  adminConfig: Partial<AdminConfig> | undefined,
  rng: () => number,
  logs: CombatLogEntry[],
  popups: FloatingPopup[],
  events: BattleEvent[],
  fxEvents: CombatFxEvent[]
): CombatUnit[] {
  const res = resolveMultiStepTurn({
    units,
    actorId,
    round,
    adminConfig,
    rng,
    skipTurnStartTicks: true,
    chooseNextDecision: (cur, actor, locked, _step, step2Used) =>
      chooseAiDecision(actor, cur, rng, adminConfig, locked, step2Used),
  });
  logs.push(...res.logEntries);
  popups.push(...res.popups);
  events.push(...res.events);
  fxEvents.push(...res.fxEvents);
  return res.updatedUnits;
}

export interface RaidSpecialTurnResult {
  handled: boolean;
  fxEvents?: CombatFxEvent[];
  units: CombatUnit[];
  raid: BattleRaidState;
  logs: CombatLogEntry[];
  popups: FloatingPopup[];
  events: BattleEvent[];
}

/**
 * Resolves a Sentinel-4's turn in Stage 2 Wave 2.
 * Every 4th own turn: "Quét Hành Lang" (row attack x1.3 ATK, telegraphed 1 turn earlier).
 */
export function resolveSentinelRaidTurn(
  battle: BattleState,
  sentinelId: string,
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random
): RaidSpecialTurnResult {
  const raid = battle.raid;
  const sentinelIdx = battle.units.findIndex((u) => u.id === sentinelId);
  if (!raid || sentinelIdx < 0) {
    return {
      handled: false,
      units: battle.units,
      raid: battle.raid!,
      logs: [],
      popups: [],
      events: [],
    };
  }
  const sentinel = battle.units[sentinelIdx];
  if (!sentinel.alive || sentinel.raidRole !== 'sentinel') {
    return {
      handled: false,
      units: battle.units,
      raid,
      logs: [],
      popups: [],
      events: [],
    };
  }

  let units = battle.units.map((u) => ({ ...u }));
  const nextCount = (sentinel.raidActionCounter ?? 0) + 1;
  units[sentinelIdx] = { ...units[sentinelIdx], raidActionCounter: nextCount };
  const nextTelegraphs = { ...(raid.sentinelTelegraphs ?? {}) };
  const nextRaid: BattleRaidState = {
    ...raid,
    sentinelTelegraphs: nextTelegraphs,
  };
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  const events: BattleEvent[] = [];
  const fxEvents: CombatFxEvent[] = [];

  const ticked = runRaidTurnStartTicks(
    units,
    sentinelId,
    battle.round,
    adminConfig,
    rng,
    logs,
    popups,
    events
  );
  units = ticked.units;
  if (!ticked.canAct) {
    units[sentinelIdx] = {
      ...units[sentinelIdx],
      raidActionCounter: nextCount - 1,
    };
    return { handled: true, units, raid, logs, popups, events };
  }

  if (nextCount % 4 === 0) {
    const livingRows = getLivingAllyRows(units);
    const prevTele = nextTelegraphs[sentinelId];
    const targetRow =
      prevTele && livingRows.includes(prevTele.row)
        ? prevTele.row
        : livingRows.length > 0
        ? livingRows[Math.floor(rng() * livingRows.length)]
        : null;
    delete nextTelegraphs[sentinelId];

    if (targetRow) {
      logs.push(
        makeRaidLog(
          battle.round,
          sentinel.name,
          `${sentinel.name} tung Quét Hành Lang vào ${RAID_ROW_LABEL_VI[targetRow]} (x1.3 ATK)!`
        )
      );
      const targets = units.filter(
        (u) => u.side === 'ally' && u.alive && u.row === targetRow
      );
      let attacker = units[sentinelIdx];
      for (let i = 0; i < targets.length; i++) {
        const tIdx = units.findIndex((u) => u.id === targets[i].id);
        if (tIdx < 0 || !units[tIdx].alive) continue;
        const dmgRes = applyDamageToUnit(
          units,
          attacker,
          units[tIdx],
          attacker.derived.attackPower * RAID_BASIC_ATTACK_MULT * 1.3,
          {
            round: battle.round,
            actionMeta: {
              skillId: 'raid_sentinel_sweep',
              hitIndex: i + 1,
              totalHits: targets.length,
            },
            tag: 'SKILL',
            adminConfig,
            rng,
            events,
          }
        );
        attacker = dmgRes.attackerAfter;
        units[sentinelIdx] = attacker;
        units[tIdx] = dmgRes.targetAfter;
        logs.push(...dmgRes.logs);
        popups.push(...dmgRes.popups);
      }
      fxEvents.push(
        ...makeRaidFx(
          units,
          sentinelId,
          targets.map((u) => u.id),
          'laser'
        )
      );
    }

    return {
      handled: true,
      units,
      raid: nextRaid,
      logs,
      popups,
      events,
      fxEvents,
    };
  }

  // Telegraph 1 own turn earlier (3rd, 7th, 11th...)
  if (nextCount % 4 === 3) {
    const livingRows = getLivingAllyRows(units);
    if (livingRows.length > 0) {
      const row = livingRows[Math.floor(rng() * livingRows.length)];
      nextTelegraphs[sentinelId] = {
        source: 'sentinel',
        sourceUnitId: sentinelId,
        row,
        rows: [row],
        round: battle.round,
        labelVi: 'Quét Hành Lang',
        labelEn: 'Corridor Sweep',
      };
      logs.push(
        makeRaidLog(
          battle.round,
          sentinel.name,
          `${sentinel.name} đang khóa ${RAID_ROW_LABEL_VI[row]} cho đòn Quét Hành Lang!`,
          'enemy',
          'SYSTEM'
        )
      );
    }
  }

  // Other turns: normal AI turn
  units = runRaidNormalAiAction(
    units,
    sentinelId,
    battle.round,
    adminConfig,
    rng,
    logs,
    popups,
    events,
    fxEvents
  );

  return {
    handled: true,
    units,
    raid: nextRaid,
    logs,
    popups,
    events,
    fxEvents,
  };
}

/**
 * Resolves a single KEMETE action in Stage 3 (ITEMS 7, 8, 9).
 */
export function resolveKemeteRaidTurn(
  battle: BattleState,
  kemeteId: string,
  adminConfig?: Partial<AdminConfig>,
  rng: () => number = Math.random
): RaidSpecialTurnResult {
  const raid = battle.raid;
  const kemeteIdx = battle.units.findIndex((u) => u.id === kemeteId);
  if (!raid || kemeteIdx < 0) {
    return {
      handled: false,
      units: battle.units,
      raid: battle.raid!,
      logs: [],
      popups: [],
      events: [],
    };
  }
  const kemeteStart = battle.units[kemeteIdx];
  if (!kemeteStart.alive || kemeteStart.raidRole !== 'kemete') {
    return {
      handled: false,
      units: battle.units,
      raid,
      logs: [],
      popups: [],
      events: [],
    };
  }

  let units = battle.units.map((u) => ({ ...u }));
  let nextRaid: BattleRaidState = { ...raid };
  const logs: CombatLogEntry[] = [];
  const popups: FloatingPopup[] = [];
  const events: BattleEvent[] = [];
  const fxEvents: CombatFxEvent[] = [];

  // Ticks run once per round (Kemete acts several times a round)
  if (nextRaid.kemeteLastTickRound !== battle.round) {
    nextRaid.kemeteLastTickRound = battle.round;
    const ticked = runRaidTurnStartTicks(
      units,
      kemeteId,
      battle.round,
      adminConfig,
      rng,
      logs,
      popups,
      events
    );
    units = ticked.units;
    if (!ticked.canAct) {
      return { handled: true, units, raid: nextRaid, logs, popups, events };
    }
  }

  const actNo = (nextRaid.kemeteActionCount ?? 0) + 1;
  nextRaid.kemeteActionCount = actNo;
  units[kemeteIdx] = { ...units[kemeteIdx], raidActionCounter: actNo };

  // ITEM 7: Shield Break causes Kemete to lose its next action
  if (nextRaid.kemeteSkipNextAction) {
    nextRaid.kemeteSkipNextAction = false;
    popups.push({
      id: nextId('pop'),
      unitId: kemeteId,
      text: 'MẤT LƯỢT',
      tone: 'status',
    });
    logs.push(
      makeRaidLog(
        battle.round,
        kemeteStart.name,
        `${kemeteStart.name} đang quá tải sau khi vỡ khiên — mất lượt hành động!`,
        'enemy',
        'STATUS'
      )
    );
    return { handled: true, units, raid: nextRaid, logs, popups, events };
  }

  const P = Math.max(1, nextRaid.parties);
  const phase = nextRaid.kemetePhase ?? 1;
  const livingAllies = () => units.filter((u) => u.side === 'ally' && u.alive);

  const performSingleHit = (
    targetId: string,
    atkMult: number,
    skillId: string,
    tag: 'ATTACK' | 'SKILL',
    hitIndex = 1,
    totalHits = 1
  ) => {
    const tIdx = units.findIndex((u) => u.id === targetId);
    if (tIdx < 0 || !units[tIdx].alive || !units[kemeteIdx].alive) return;
    const dmgRes = applyDamageToUnit(
      units,
      units[kemeteIdx],
      units[tIdx],
      units[kemeteIdx].derived.attackPower * RAID_BASIC_ATTACK_MULT * atkMult,
      {
        round: battle.round,
        actionMeta: { skillId, hitIndex, totalHits },
        tag,
        adminConfig,
        rng,
        events,
      }
    );
    units[kemeteIdx] = dmgRes.attackerAfter;
    units[tIdx] = dmgRes.targetAfter;
    logs.push(...dmgRes.logs);
    popups.push(...dmgRes.popups);
  };

  // Every 4th action: "Quét Laser" (or MK V+ "Quét Laser Kép")
  if (actNo % 4 === 0) {
    const rowCount = nextRaid.mk >= 5 ? 2 : 1;
    const livingRows = getLivingAllyRows(units);
    const teleRows =
      nextRaid.telegraph?.source === 'kemete_laser'
        ? (nextRaid.telegraph.rows ?? [nextRaid.telegraph.row]).filter((r) =>
            livingRows.includes(r)
          )
        : [];
    const targetRows =
      teleRows.length > 0
        ? teleRows
        : pickRandomRows(livingRows, rowCount, rng);
    nextRaid.telegraph = null;

    if (targetRows.length > 0) {
      const skillName =
        nextRaid.mk >= 5 ? 'Quét Laser Kép' : 'Quét Laser';
      logs.push(
        makeRaidLog(
          battle.round,
          kemeteStart.name,
          `${kemeteStart.name} phóng ${skillName} vào ${rowNames(targetRows)} (x1.8 ATK)!`
        )
      );
      const victims = units.filter(
        (u) => u.side === 'ally' && u.alive && targetRows.includes(u.row)
      );
      for (let i = 0; i < victims.length; i++) {
        performSingleHit(
          victims[i].id,
          1.8,
          'raid_kemete_laser',
          'SKILL',
          i + 1,
          victims.length
        );
      }
      fxEvents.push(
        ...makeRaidFx(
          units,
          kemeteId,
          victims.map((u) => u.id),
          'laser'
        )
      );
    }
    return {
      handled: true,
      units,
      raid: nextRaid,
      logs,
      popups,
      events,
      fxEvents,
    };
  }

  // Every 4th action offset by 2 (2, 6, 10...): Phase skill
  if (actNo % 4 === 2) {
    const toggle = nextRaid.kemetePhaseSkillToggle ?? 0;
    nextRaid.kemetePhaseSkillToggle = toggle + 1;

    if (phase === 1) {
      if (toggle % 2 === 0) {
        // "Tường Lửa Cách Ly": 2 rounds non-Siege damage -30%
        nextRaid.kemeteFirewallRoundsLeft = 2;
        units[kemeteIdx] = { ...units[kemeteIdx], raidFirewallActive: true };
        popups.push({
          id: nextId('pop'),
          unitId: kemeteId,
          text: 'TƯỜNG LỬA',
          tone: 'buff',
        });
        logs.push(
          makeRaidLog(
            battle.round,
            kemeteStart.name,
            `${kemeteStart.name} bật Tường Lửa Cách Ly (2 vòng: sát thương từ phi cơ không thuộc Siege giảm 30%)!`
          )
        );
      } else {
        // "Khóa Mục Tiêu Xâm Nhập": P targets, 3 shots each at x0.6 ATK
        const pool = [...livingAllies()];
        const chosen: CombatUnit[] = [];
        while (pool.length > 0 && chosen.length < P) {
          chosen.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
        }
        logs.push(
          makeRaidLog(
            battle.round,
            kemeteStart.name,
            `${kemeteStart.name} tung Khóa Mục Tiêu Xâm Nhập vào ${chosen.length} mục tiêu (3 phát x0.6 ATK)!`
          )
        );
        for (const t of chosen) {
          for (let shot = 1; shot <= 3; shot++) {
            performSingleHit(
              t.id,
              0.6,
              'raid_kemete_lockon',
              'SKILL',
              shot,
              3
            );
          }
        }
        fxEvents.push(
          ...makeRaidFx(
            units,
            kemeteId,
            chosen.map((u) => u.id),
            'railgun'
          )
        );
      }
      return {
        handled: true,
        units,
        raid: nextRaid,
        logs,
        popups,
        events,
        fxEvents,
      };
    }

    if (phase === 2) {
      // "Xâm Nhập Hệ Thống": 2 x P GEARs lose 30% of current SP (+ MK IV Khóa Vũ Khí), then 1 normal attack
      const pool = [...livingAllies()];
      const maxHacked = 2 * P;
      const hackedIds = new Set<string>();
      while (pool.length > 0 && hackedIds.size < maxHacked) {
        const picked = pool.splice(Math.floor(rng() * pool.length), 1)[0];
        hackedIds.add(picked.id);
      }
      units = units.map((u) => {
        if (!hackedIds.has(u.id) || !u.alive) return u;
        const spLoss = Math.round(u.sp * 0.3);
        const nextSp = Math.max(0, u.sp - spLoss);
        let nextLock = u.raidSkillLock ?? null;

        // ITEM 9 MK IV+: Khóa Vũ Khí locks one random active skill for 2 rounds
        if (nextRaid.mk >= 4) {
          const activeSkills = (u.equippedSkillIds ?? []).filter((sid) => {
            const def = getSkillById(sid, adminConfig);
            return def && def.category !== 'passive';
          });
          if (activeSkills.length > 0) {
            const lockId =
              activeSkills[Math.floor(rng() * activeSkills.length)];
            nextLock = { skillId: lockId, roundsLeft: 2 };
          }
        }

        popups.push({
          id: nextId('pop'),
          unitId: u.id,
          text: nextLock ? `-${spLoss} SP / KHÓA` : `-${spLoss} SP`,
          tone: 'status',
        });
        return {
          ...u,
          sp: nextSp,
          ...(nextLock !== u.raidSkillLock ? { raidSkillLock: nextLock } : {}),
        };
      });
      logs.push(
        makeRaidLog(
          battle.round,
          kemeteStart.name,
          `${kemeteStart.name} kích hoạt Xâm Nhập Hệ Thống (${hackedIds.size} phi cơ mất 30% SP${
            nextRaid.mk >= 4 ? ' + Khóa Vũ Khí 2 vòng' : ''
          })!`
        )
      );

      // Followed by one normal attack
      const aliveAfterHack = livingAllies();
      if (aliveAfterHack.length > 0) {
        const target =
          aliveAfterHack[Math.floor(rng() * aliveAfterHack.length)];
        performSingleHit(target.id, 1.0, 'attack', 'ATTACK', 1, 1);
        fxEvents.push(...makeRaidFx(units, kemeteId, [target.id], 'railgun'));
      }
      return {
        handled: true,
        units,
        raid: nextRaid,
        logs,
        popups,
        events,
        fxEvents,
      };
    }

    // Phase 3 alternating: "Xung EMP" / "Bão Tên Lửa"
    if (toggle % 2 === 0) {
      // "Xung EMP": all living allies lose 30% of current shield
      units = units.map((u) => {
        if (u.side !== 'ally' || !u.alive || u.shield <= 0) return u;
        const loss = Math.round(u.shield * 0.3);
        popups.push({
          id: nextId('pop'),
          unitId: u.id,
          text: `EMP -${loss} SHD`,
          tone: 'status',
        });
        return { ...u, shield: Math.max(0, u.shield - loss) };
      });
      logs.push(
        makeRaidLog(
          battle.round,
          kemeteStart.name,
          `${kemeteStart.name} phát Xung EMP — toàn bộ đồng minh mất 30% khiên hiện tại!`
        )
      );
    } else {
      // "Bão Tên Lửa": 3 x P random hits at x0.7 ATK
      const totalShots = 3 * P;
      logs.push(
        makeRaidLog(
          battle.round,
          kemeteStart.name,
          `${kemeteStart.name} phóng Bão Tên Lửa (${totalShots} phát ngẫu nhiên x0.7 ATK)!`
        )
      );
      const hitIds: string[] = [];
      for (let i = 1; i <= totalShots; i++) {
        const pool = livingAllies();
        if (pool.length === 0) break;
        const target = pool[Math.floor(rng() * pool.length)];
        performSingleHit(
          target.id,
          0.7,
          'raid_kemete_missiles',
          'SKILL',
          i,
          totalShots
        );
        hitIds.push(target.id);
      }
      fxEvents.push(...makeRaidFx(units, kemeteId, hitIds, 'missile'));
    }
    return {
      handled: true,
      units,
      raid: nextRaid,
      logs,
      popups,
      events,
      fxEvents,
    };
  }

  // Other actions (actNo % 4 === 1 or 3): normal AI turn
  units = runRaidNormalAiAction(
    units,
    kemeteId,
    battle.round,
    adminConfig,
    rng,
    logs,
    popups,
    events,
    fxEvents
  );

  // One action before Quét Laser (actNo % 4 === 3): announce laser row(s)
  if (actNo % 4 === 3) {
    const livingRows = getLivingAllyRows(units);
    const rowCount = nextRaid.mk >= 5 ? 2 : 1;
    const rows = pickRandomRows(livingRows, rowCount, rng);
    if (rows.length > 0) {
      const labelVi = nextRaid.mk >= 5 ? 'Quét Laser Kép' : 'Quét Laser';
      const labelEn =
        nextRaid.mk >= 5 ? 'Twin Laser Sweep' : 'Laser Sweep';
      nextRaid.telegraph = {
        source: 'kemete_laser',
        sourceUnitId: kemeteId,
        row: rows[0],
        rows,
        round: battle.round,
        labelVi,
        labelEn,
      };
      logs.push(
        makeRaidLog(
          battle.round,
          kemeteStart.name,
          `Cảnh báo: ${kemeteStart.name} đang tụ năng lượng ${labelVi} vào ${rowNames(rows)}!`,
          'enemy',
          'SYSTEM'
        )
      );
    }
  }

  return {
    handled: true,
    units,
    raid: nextRaid,
    logs,
    popups,
    events,
    fxEvents,
  };
}
