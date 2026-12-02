import type {
  EventCapRule,
  EventModifierTarget,
  GameEvent,
} from '../types/game';

export const DEFAULT_EVENT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_EVENT_CAP_MAX_PCT = 200;
export const DEFAULT_EVENT_CAP_MIN_PCT = -90;

export const EVENT_MODIFIER_TARGETS: readonly EventModifierTarget[] = [
  'exp',
  'credits',
  'wp',
  'damage',
  'def',
  'hp',
  'shield',
  'spRegen',
  'critRate',
  'dropRate',
  'shopPrice',
  'enemyCount',
  'enemyGear',
] as const;

export const EVENT_ICON_IDS: readonly string[] = [
  'EV01',
  'EV02',
  'EV03',
  'EV04',
  'EV05',
  'EV06',
  'EV07',
  'EV08',
  'EV09',
  'EV10',
  'EV11',
  'EV12',
  'EV13',
  'EV14',
  'EV15',
  'EV16',
] as const;

export const EVENT_ICON_ID_SET = new Set<string>(EVENT_ICON_IDS);

export const DEFAULT_EVENT_CAPS: Record<EventModifierTarget, EventCapRule> = {
  exp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  credits: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  wp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  damage: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  def: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  hp: { maxPct: DEFAULT_EVENT_CAP_MAX_PCT, minPct: DEFAULT_EVENT_CAP_MIN_PCT },
  shield: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  spRegen: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  critRate: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  dropRate: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  shopPrice: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  enemyCount: {
    maxPct: 200,
    minPct: -90,
  },
  enemyGear: {
    maxPct: 30,
    minPct: -30,
  },
};

export const SYS_EVENT_GOLDEN_HOUR_ID = 'sys_golden_hour';
export const SYS_EVENT_WP_WEEK_ID = 'sys_wp_week';
export const SYS_EVENT_ENEMY_REINFORCE_ID = 'sys_enemy_reinforce';

/**
 * Default system event templates (all disabled by default so untouched
 * settings produce identical battles and rewards).
 */
export const SYS_EVENT_TEMPLATES: readonly GameEvent[] = [
  {
    id: SYS_EVENT_GOLDEN_HOUR_ID,
    nameVi: 'Giờ vàng',
    nameEn: 'Golden Hour',
    descriptionVi:
      'Tăng +50% EXP và +50% Credits vào Thứ 7 & Chủ nhật hằng tuần (20:00, kéo dài 120 phút).',
    descriptionEn:
      'Boosts EXP +50% and Credits +50% every Saturday & Sunday at 20:00 (120 min).',
    iconId: 'EV10',
    enabled: false,
    modifiers: [
      { target: 'exp', percent: 50, side: 'player' },
      { target: 'credits', percent: 50, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'weekly',
      days: [0, 6],
      start: '20:00',
      lengthMin: 120,
    },
    createdBy: 'sys',
    priority: 100,
  },
  {
    id: SYS_EVENT_WP_WEEK_ID,
    nameVi: 'Tuần WP',
    nameEn: 'WP Week',
    descriptionVi:
      'Tăng +100% War Points nhận được sau mỗi trận chiến cho tới khi tắt.',
    descriptionEn:
      'Boosts War Points earned from battles by +100% until turned off.',
    iconId: 'EV09',
    enabled: false,
    modifiers: [{ target: 'wp', percent: 100, side: 'player' }],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 90,
  },
  {
    id: SYS_EVENT_ENEMY_REINFORCE_ID,
    nameVi: 'Địch tăng viện',
    nameEn: 'Enemy reinforcements',
    descriptionVi: 'Địch tăng quân: thêm tàu và cấp GEAR',
    descriptionEn: 'Enemy reinforcements: more ships and higher GEAR level',
    iconId: 'EV11',
    enabled: false,
    modifiers: [
      { target: 'enemyCount', percent: 30, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
    ],
    scope: 'global',
    duration: { kind: 'combats', n: 5 },
    createdBy: 'sys',
    priority: 80,
  },
];

export function cloneGameEvent(ev: GameEvent): GameEvent {
  return {
    ...ev,
    modifiers: ev.modifiers.map((m) => ({ ...m })),
    scope:
      ev.scope === 'global'
        ? 'global'
        : 'base' in ev.scope
          ? { base: ev.scope.base }
          : { region: ev.scope.region },
    duration:
      ev.duration.kind === 'weekly'
        ? { ...ev.duration, days: [...ev.duration.days] }
        : { ...ev.duration },
  };
}

export function cloneDefaultEvents(): GameEvent[] {
  return SYS_EVENT_TEMPLATES.map(cloneGameEvent);
}

export function cloneDefaultEventCaps(): Record<
  EventModifierTarget,
  EventCapRule
> {
  const out = {} as Record<EventModifierTarget, EventCapRule>;
  for (const target of EVENT_MODIFIER_TARGETS) {
    out[target] = { ...DEFAULT_EVENT_CAPS[target] };
  }
  return out;
}
