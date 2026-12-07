import type {
  EventCapRule,
  EventModifierTarget,
  GameEvent,
} from '../types/game';

export const DEFAULT_EVENT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_EVENT_CAP_MAX_PCT = 999_999_999;
export const DEFAULT_EVENT_CAP_MIN_PCT = -100;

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
  'merchantUpgradePct',
  'merchantExtraItems',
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
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  enemyGear: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  merchantUpgradePct: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
  merchantExtraItems: {
    maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    minPct: DEFAULT_EVENT_CAP_MIN_PCT,
  },
};

export const SYS_EVENT_GOLDEN_HOUR_ID = 'sys_golden_hour';
export const SYS_EVENT_NATIONAL_SUPPORT_ID = 'sys_national_support';
export const SYS_EVENT_WP_WEEK_ID = 'sys_wp_week';
export const SYS_EVENT_ENEMY_REINFORCE_ID = 'sys_enemy_reinforce';
export const SYS_EVENT_INTEL_FESTIVAL_ID = 'sys_intel_festival';
export const SYS_EVENT_SCOUT_CONTEST_ID = 'sys_scout_contest';

/**
 * Default system event templates.
 */
export const SYS_EVENT_TEMPLATES: readonly GameEvent[] = [
  {
    id: SYS_EVENT_GOLDEN_HOUR_ID,
    nameVi: 'Giờ vàng',
    nameEn: 'Golden Hour',
    descriptionVi:
      'Thắng trận nhận thêm +100% EXP, Credit, WP. Bật 3 tháng game, nghỉ 9 tháng.',
    descriptionEn:
      'Gain +100% EXP, Credits, and WP on victory. Active for 3 game months, rests 9 months.',
    iconId: 'EV10',
    enabled: true,
    modifiers: [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 100, side: 'player' },
      { target: 'wp', percent: 100, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 100,
    winOnly: true,
  },
  {
    id: SYS_EVENT_NATIONAL_SUPPORT_ID,
    nameVi: 'Hỗ trợ quốc gia',
    nameEn: 'National support',
    descriptionVi:
      'Thắng trận nhận thêm +100% EXP, +200% Credit, +100% WP. Bật 9 tháng game, nghỉ 18 tháng, bắt đầu sau 3 tháng.',
    descriptionEn:
      'Gain +100% EXP, +200% Credits, and +100% WP on victory. Active for 9 game months, rests 18 months, starts after 3 months.',
    iconId: 'EV07',
    enabled: true,
    modifiers: [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 200, side: 'player' },
      { target: 'wp', percent: 100, side: 'player' },
    ],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 9,
      cooldownMonths: 18,
      offsetMonths: 3,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 95,
    winOnly: true,
  },
  {
    id: SYS_EVENT_WP_WEEK_ID,
    nameVi: 'Tuần WP',
    nameEn: 'WP Week',
    descriptionVi:
      'Tăng +100% War Points nhận được sau mỗi trận chiến. Bật 3 tháng game, nghỉ 9 tháng, bắt đầu sau 3 tháng.',
    descriptionEn:
      'Boosts War Points earned from battles by +100%. Active for 3 game months, rests 9 months, starts after 3 months.',
    iconId: 'EV09',
    enabled: true,
    modifiers: [{ target: 'wp', percent: 100, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 90,
    startAfterMonths: 3,
  },
  {
    id: SYS_EVENT_ENEMY_REINFORCE_ID,
    nameVi: 'Địch tăng viện',
    nameEn: 'Enemy reinforcements',
    descriptionVi: 'Địch tăng quân: thêm tàu và cấp GEAR',
    descriptionEn: 'Enemy reinforcements: more ships and higher GEAR level',
    iconId: 'EV11',
    enabled: true,
    modifiers: [
      { target: 'enemyCount', percent: 30, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
    ],
    scope: 'global',
    duration: { kind: 'combats', n: 5 },
    createdBy: 'sys',
    priority: 80,
  },
  {
    id: SYS_EVENT_INTEL_FESTIVAL_ID,
    nameVi: 'Ngày hội do thám',
    nameEn: 'Intel festival',
    descriptionVi:
      'Mỗi món hàng thương nhân tình báo có +15% cơ hội nâng lên 1 bậc. Bật 2 tháng game, nghỉ 10 tháng, bắt đầu từ tháng 2.',
    descriptionEn:
      'Each intel merchant item gains +15% chance to upgrade by one tier. Active for 2 game months, rests 10 months, starts at month 2.',
    iconId: 'EV13',
    enabled: true,
    modifiers: [{ target: 'merchantUpgradePct', percent: 15, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 10,
      offsetMonths: 1,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 75,
  },
  {
    id: SYS_EVENT_SCOUT_CONTEST_ID,
    nameVi: 'Cuộc thi trinh sát',
    nameEn: 'Scout contest',
    descriptionVi:
      'Thương nhân tình báo mang thêm +1..2 món mỗi lần xuất hiện. Bật 2 tháng game, nghỉ 10 tháng, bắt đầu từ tháng 8.',
    descriptionEn:
      'Intel merchant brings +1..2 extra items per visit. Active for 2 game months, rests 10 months, starts at month 8.',
    iconId: 'EV14',
    enabled: true,
    modifiers: [{ target: 'merchantExtraItems', percent: 2, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'worldMonths',
      activeMonths: 2,
      cooldownMonths: 10,
      offsetMonths: 7,
      repeat: true,
    },
    createdBy: 'sys',
    priority: 74,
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
