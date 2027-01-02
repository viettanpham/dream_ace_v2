export type Language = 'vi' | 'en';

export type StatKey =
  | 'attack'
  | 'defense'
  | 'fuel'
  | 'spirit'
  | 'shield'
  | 'evasion';

export type MechClassId = 'striker' | 'interceptor' | 'siege' | 'support';

export type StatBlock = Record<StatKey, number>;

export interface StatMeta {
  key: StatKey;
  label: string;
  shortLabel: string;
  effectSummary: string;
}

export interface DerivedStats {
  maxHp: number;
  maxShield: number;
  maxSp: number;
  speed: number;
  attackPower: number;
  defenseRating: number;
  dodgeChance: number; // 0 to 45 (%)
  critChance: number; // 5 to 65 (%)
  skillPower: number;
  armorPiercePct: number; // from equipped weapon/item traits (0 to 50)
  accuracyPct?: number; // from equipped radar/item traits (0 to 30)
  splashPct: number; // splash damage % on basic attacks (0 to 40)
  spRegenPerTurn: number; // bonus SP regen per turn from item traits + passives
  passiveSkillDmgPct: number; // from Striker passive
  critDamagePct?: number; // S1c-1: bonus critical damage percentage points (e.g. 25 => +25%)
  healPowerPct?: number; // S1c-1: bonus outgoing HP heal percentage points
  shieldPowerPct?: number; // S1c-1: bonus outgoing shield restore percentage points
  shieldRegenPctAdd?: number; // S1c-1: additive per-turn shield regen % + cap
  hpRegenPctAdd?: number; // S1c-1: additive own-turn-start self HP regen %
  executeDmgPct?: number; // S1c-1: bonus damage % vs targets below 30% HP
  lastStandDefPct?: number; // S1c-1: bonus own DEF % while own HP below 30%
  healCooldownTurns?: number; // MG1b: cooldown reduction on heal/shield-restore skills
  overhealToShieldPct?: number; // MG1b: % of instant skill HP overheal converted to shield
}

export type StatusEffectType =
  | 'burn'
  | 'shield_break'
  | 'shield_cracked'
  | 'slow'
  | 'silence'
  | 'stealth'
  | 'vulnerable'
  | 'def_up'
  | 'def_down'
  | 'eva_up'
  | 'atk_up'
  | 'spd_up'
  | 'primary_dmg_up'
  | 'skill_dmg_up'
  | 'sure_hit'
  | 'counter'
  | 'evade_all'
  | 'invincible'
  | 'regen_hp'
  | 'siege_mode'
  | 'siege_defense'
  | 'charging'
  | 'registry_effect';

export interface ActiveStatusEffect {
  type: StatusEffectType;
  turnsRemaining: number; // 99 for active toggle stances
  magnitude?: number; // e.g., 0.25 = +25%
  charges?: number; // e.g., sure_hit (2), counter (1)
  breakOnAttack?: boolean; // Camouflage breaks on next attack
  isDebuff?: boolean;
  sourceSkillId?: string;
  targetId?: string; // stored target for Charge Shot
  sourceName?: string;
  registryId?: string; // S1a: status registry id for registry-only effects
  stacks?: number; // S1a: current stack count (>= 1)
  sourceId?: string; // S1a: caster unit id
}

export type SkillClassScope = 'general' | MechClassId;

export type SkillCategory = 'normal' | 'special' | 'elite' | 'passive';

export type SkillTargetType =
  | 'self'
  | 'single_enemy'
  | 'multi_enemy'
  | 'all_enemies'
  | 'single_ally'
  | 'all_allies';

export type SkillIconKey =
  | 'shield'
  | 'wind'
  | 'flame'
  | 'crosshair'
  | 'target'
  | 'zap'
  | 'bomb'
  | 'battery'
  | 'ghost'
  | 'orbit'
  | 'anchor'
  | 'fortress'
  | 'snowflake'
  | 'shield_off'
  | 'eye_off'
  | 'ray'
  | 'sword'
  | 'rotate'
  | 'corner_down_left'
  | 'gauge'
  | 'radio'
  | 'sparkles'
  | 'skull'
  | 'heart'
  | 'radar'
  | 'bolt'
  | 'plus_circle'
  | 'waves'
  | 'swords'
  | 'shield_plus'
  | 'feather'
  | 'sun'
  | 'cleanse'
  | 'star'
  | 'remove_moderator'
  | 'explosion'
  | 'flare'
  | 'health_cross'
  | 'security'
  | 'shield_with_heart'
  | 'center_focus_strong'
  | 'air'
  | 'health_and_safety'
  | 'add_moderator'
  | 'shield_moon'
  | 'healing'
  | 'verified_user'
  | 'volunteer_activism'
  | 'battery_charging_full'
  | 'bubble_chart'
  | 'block'
  | 'ac_unit';

export type PassiveStatKey =
  | 'attackPct'
  | 'defPct'
  | 'evaPct'
  | 'speedFlat'
  | 'spRegenFlat'
  | 'maxHpPct'
  | 'maxShieldPct'
  | 'critFlat'
  | 'critDamagePct'
  | 'dodgeFlat'
  | 'armorPierceFlat'
  | 'healPowerPct'
  | 'shieldPowerPct'
  | 'shieldRegenPctAdd'
  | 'hpRegenPctAdd'
  | 'executeDmgPct'
  | 'lastStandDefPct'
  | 'healCooldownTurns'
  | 'overhealToShieldPct';

export type SkillEffectSpecKind =
  | 'damage'
  | 'heal_hp_pct'
  | 'restore_shield_pct'
  | 'restore_sp'
  | 'apply_status';

export interface SkillEffectSpec {
  kind: SkillEffectSpecKind;
  target?: 'skill' | 'self';
  powerMultiplier?: number;
  pct?: number;
  amount?: number;
  value?: number;
  statusId?: string;
  duration?: number;
}

export interface PassiveStatEntry {
  key: PassiveStatKey;
  perLevel: number;
}

export type SkillEffectKind =
  | 'buff_def'
  | 'buff_eva'
  | 'buff_primary_dmg'
  | 'buff_skill_dmg'
  | 'buff_sure_hit'
  | 'multi_attack'
  | 'splash_attack'
  | 'charge_attack'
  | 'stealth_turns'
  | 'aoe_elite_attack'
  | 'toggle_siege_mode'
  | 'toggle_siege_defense'
  | 'attack_slow'
  | 'attack_shield_break'
  | 'stealth_until_attack'
  | 'pierce_all_elite'
  | 'attack_pierce'
  | 'counter_stance'
  | 'retreat_back_eva'
  | 'buff_speed'
  | 'silence_target'
  | 'evade_all_round'
  | 'berserker_buff'
  | 'heal_single'
  | 'scan_reveal'
  | 'energize_single'
  | 'sp_transfer'
  | 'heal_field_hot'
  | 'energize_shield_field'
  | 'team_atk_up'
  | 'team_def_up'
  | 'team_eva_up'
  | 'invincible_ally'
  | 'purify_team'
  | 'full_recovery_elite'
  | 'passive_skill_dmg'
  | 'passive_def_pct'
  | 'passive_eva_spd'
  | 'passive_sp_regen'
  | 'passive_stat'
  | 'spec';

export type SkillRegistryTag = 'sys' | 'mod';

export type SkillTierKind = 'credit' | 'wp' | 'card';

export interface SkillTierClassConfig {
  creditCount: number;
  cardCount: number;
}

export interface SkillTierKindConfig {
  active: SkillTierClassConfig;
  passive: SkillTierClassConfig;
}

export type SkillTiersConfig = Record<MechClassId, SkillTierKindConfig>;

export interface SkillDefinition {
  id: string;
  classScope: SkillClassScope;
  category: SkillCategory;
  icon: SkillIconKey;
  unlockLevel: number;
  spCost: number;
  cooldown: number; // turns (0 for toggles / passives / once-per-battle)
  targetType: SkillTargetType;
  effectKind: SkillEffectKind;
  powerMultiplier?: number; // e.g., 1.3 for 130%
  shieldDamageMult?: number; // e.g., 1.5 for Aegis Sunder shield damage multiplier
  secondaryRatio?: number; // e.g., 0.5 for 50% splash, 0.3 for 30% pierce
  buffMagnitude?: number; // e.g., 0.25 for +25%
  secondaryMagnitude?: number; // e.g., second stat bonus in dual buffs
  duration?: number; // turns
  maxTargets?: number; // e.g., 3 for Strafing Run
  charges?: number; // e.g., 2 for Target Lock
  spAmount?: number; // e.g., +20 SP / +10 SP
  passiveStats?: PassiveStatEntry[]; // S1c-1: generic per-level passive stat table (1-2 entries)
  effects?: SkillEffectSpec[]; // S1c-2: generic composable skill effect specs (1-3 entries)
  oncePerBattle?: boolean;
  isToggle?: boolean;
  phaseOverride?: 'step2' | 'step3';
  openingCardId?: string;
  tier?: SkillTierKind;
  registryTag?: SkillRegistryTag;
  /** EVENT2-C: Optional skill owner tag (e.g. 'mothership'). */
  owner?: 'mothership' | string;
  /** EVENT2-C: Required MK tier (1..10) when owner === 'mothership'. */
  mothershipMk?: number;
}

export interface SkillModDefinition extends SkillDefinition {
  category: 'normal' | 'passive';
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  iconId: string;
  disabled?: boolean;
  registryTag: 'mod';
}

export interface OpeningCardDefinition {
  id: string;
  skillId: string;
  classId: MechClassId;
  category: 'special' | 'elite' | 'passive' | 'normal';
  warPointCost: number;
}

export interface SkillValidationResult {
  ok: boolean;
  reason:
    | 'ok'
    | 'invalid_gear'
    | 'invalid_skill'
    | 'class_mismatch'
    | 'max_level'
    | 'missing_card'
    | 'level_too_low'
    | 'insufficient_credits'
    | 'insufficient_wp'
    | 'is_passive'
    | 'not_learned'
    | 'already_equipped'
    | 'bar_full'
    | 'passive_slots_full';
  tier?: SkillTierKind;
  requiredGearLevel?: number;
  requiredCardId?: string;
  cost?: number;
  wpCost?: number;
}

export interface BattleSkillUsability {
  canUse: boolean;
  reason:
    | 'ok'
    | 'class_mismatch'
    | 'not_equipped'
    | 'silenced'
    | 'charging'
    | 'on_cooldown'
    | 'already_used'
    | 'blocked_by_siege'
    | 'insufficient_sp'
    | 'flux_min_sp'
    | 'used_this_turn'
    | 'revealed_this_round';
  cooldownRemaining: number;
  spCost: number;
  isToggleActive?: boolean;
}

export interface MechClassDefinition {
  id: MechClassId;
  name: string;
  chassisCode: string;
  role: string;
  description: string;
  accentHex: string;
  baseStats: StatBlock;
  perPointGain: StatBlock;
  baseHp: number;
  baseShield: number;
  baseSp: number;
  baseSpeed: number;
  signatureSkillId: string;
}

export type SectorDifficulty = 'Standard' | 'Hard' | 'Elite';

/** Units per side (1..50; default ceiling = 50). */
export type BattleSize = number;

export interface SectorWideSizeRange {
  allies: [number, number];
  enemies: [number, number];
}

export interface SectorSizeRange {
  /** Single fixed battle size for both sides. */
  fixed?: number;
  /** Weighted battle size table { [size]: weight }, e.g. { 4: 40, 6: 35, 8: 25 }. */
  weights?: Record<number, number>;
  /** Asymmetric min/max ranges for allies and enemies (enforces bigger <= smaller * 1.5). */
  wide?: SectorWideSizeRange;
}

export interface SectorSizeConfig {
  squadSize?: BattleSize;
  sizeRange?: SectorSizeRange;
}

export type BattleViewMode = 'card' | 'radar';

export type BaseType =
  | 'outpost'
  | 'colony'
  | 'relay'
  | 'fortress'
  | 'shipyard'
  | 'capital'
  | 'logistics_hub'
  | 'transit_station'
  | 'mining_station'
  | 'research_station'
  | 'habitat_station'
  | 'hightech_station'
  | 'trade_station'
  | 'gate_station'
  | 'fire_platform'
  | 'medical_station';

export type BaseTokenShape = 'round' | 'square';

export type BaseFaction = 'allied' | 'hostile' | 'neutral';

export type BaseStatus = 'operational' | 'damaged' | 'repairing';

export type BaseNpcRole =
  | 'quartermaster'
  | 'mission_officer'
  | 'pilot_for_hire'
  | 'engineer';

export interface GarrisonShipSpec {
  classId: MechClassId;
  count: number;
  isBoss?: boolean;
  isStructure?: boolean;
}

export interface MapLaneDefinition {
  id: string;
  from: string;
  to: string;
}

export interface BaseGarrisonIncomingEntry {
  count: number;
  arriveDay: number;
}

export interface BaseLifeGarrisonState {
  ready: number;
  damagedUntil: number[];
  /** BR-11: parallel array (same length as damagedUntil) of worldDay when pilot finishes resting; missing on old saves = same as damagedUntil. */
  restUntil?: number[];
  /** FOE-ECON-1: newly recruited garrison GEAR marching from own capital (optional; old saves omit). */
  incoming?: BaseGarrisonIncomingEntry[];
}

export type BaseBuildPayer = 'base' | 'commander' | 'nation';

export interface BaseLifeBuildingState {
  id: string;
  level: number;
  doneDay: number | null;
  prebuilt?: boolean;
  buildPayer?: BaseBuildPayer;
  buildCost?: number;
  buildDays?: number;
  buildNmCost?: number;
  buildWpCost?: number;
  buildWpNationPaid?: number;
  buildWpCommanderPaid?: number;
}

export type BaseMissionKind =
  | 'tuan_tra'
  | 'ho_tong'
  | 'trinh_sat'
  | 'truy_quet'
  | 'chong_pha_hoai'
  | 'phan_cong'
  | 'chan_doan_dich'
  | 'sao_huyet'
  | 'tau_me'
  | 'ho_tong_gear';

export interface BaseMission {
  id: string;
  kind: BaseMissionKind;
  targetId?: string;
  /** STORY-1a: Links a `chong_pha_hoai` or `phan_cong` mission to its WorldOp id. */
  opId?: string;
  /** EVENT2-A: Links a `ho_tong` ambush or `chan_doan_dich` intercept mission to its SupplyConvoy id. */
  convoyId?: string;
  /** GEAR-ECON-ALL: Links a `ho_tong_gear` ambush mission to its GearShipment id. */
  gearShipmentId?: string;
  /** EVENT2-B/C: Links a `sao_huyet` or `tau_me` mission to its ActiveFleetEvent id. */
  fleetEventId?: string;
  /** EVENT2-A: Assembled force count for a `phan_cong` counter-attack mission. */
  forceCount?: number;
  /** EVENT2-A/B/C: Optional reward multiplier override (e.g. 1.5, 5, 10). */
  rewardMult?: number;
  expiresDay: number;
  size?: BattleSize;
  rewardCredits: number;
  rewardWp: number;
}

export interface BaseEffectRow {
  key: string;
  value: number;
  src: string;
}

export interface BaseLifeBattleMonthState {
  month: number;
  cr: number;
  wp: number;
  n: number;
}

export interface BaseLifePopMonthCounters {
  born: number;
  died: number;
  arrived: number;
  left: number;
  /** P2-5: Refugees accepted into this base during the month. */
  refugeesIn?: number;
  /** P2-5: Refugees refused at this base during the month. */
  refugeesRefused?: number;
  /** P2-5: Residents who moved out to another base during the month. */
  movedOut?: number;
  /** P2-5: Residents who moved in from another base during the month. */
  movedIn?: number;
}

export type RefugeePolicyMode = 'auto' | 'manual';
export type RefugeePolicyValue = 'nhan_dao' | 'can_bang' | 'dong_cua';

export interface BaseRefugeePolicyState {
  mode: RefugeePolicyMode;
  value: RefugeePolicyValue;
  /** P2-5: Active policy loyalty modifier (+/- policyLoyaltyPoints). */
  loyaltyDelta?: number;
  /** P2-5: Remaining world months for active policy loyalty modifier. */
  loyaltyMonthsLeft?: number;
}

export type ResidentTransitKind = 'migrate' | 'refugee' | 'relocate';

export interface ResidentTransitEntry {
  faction: 'allied' | 'hostile';
  from: string;
  to: string;
  count: number;
  arriveDay: number;
  kind: ResidentTransitKind;
  /** Internal marker: true after a refugee group has already been redirected once. */
  redirected?: boolean;
  /** P2-6b: Final destination when waiting/transiting through a smart relay logistics hub. */
  relayFinalTo?: string;
  /** P2-6b: Days for the second relay leg D -> E. */
  relayNextDays?: number;
  /** P2-6b: Associated relocation order id for relay continuity. */
  relayOrderId?: string;
}

export type RelocationOrderActor = 'chi_huy' | 'bo_an_dan';
export type RelocationOrderStatus = 'active' | 'done' | 'cancelled';

export interface RelocationOrderLeg {
  from: string;
  to: string;
  kind: TravelLegKind;
  days: number;
  piratePenalty?: boolean;
  dangerPenalty?: boolean;
  /** Relay segment index (0 = direct or A->D, 1 = relay D->E). */
  segmentIndex?: number;
}

export interface RelocationLentFleetRecord {
  lenderId: string;
  count: number;
  arriveOriginDay: number;
  returnHomeDay: number;
}

export interface RelocationOrder {
  id: string;
  faction: 'allied' | 'hostile';
  from: string;
  to: string;
  /** Optional relay logistics base D for A -> D -> E smart relay. */
  relayVia?: string;
  legs: RelocationOrderLeg[];
  /** Effective route days for first/direct segment (A->B or A->D). */
  routeDays: number;
  /** Effective route days for relay second segment (D->E) when relayVia is set. */
  relaySecondLegDays?: number;
  /** Origin + lent fleets committed to the first segment. */
  fleets: number;
  /** Fleets committed at relay base D for the second segment. */
  relayFleets?: number;
  /** Duration of the order in days (default 10). */
  days: number;
  /** Number of days already executed (0..days). */
  daysDone?: number;
  startDay: number;
  endDay: number;
  by: RelocationOrderActor;
  status: RelocationOrderStatus;
  /** Total movers dispatched so far. */
  movedTotal?: number;
  /** Fractional carry for daily movers. */
  moverCarry?: number;
  /** Lent fleet records supporting this order. */
  lentFleets?: RelocationLentFleetRecord[];
}

export type ResidentsLogKind =
  | 'settle'
  | 'relocate'
  | 'refugee'
  | 'camp'
  | 'policy'
  | 'fleet';

export interface ResidentsLogEntry {
  day: number;
  faction: 'allied' | 'hostile';
  kind: ResidentsLogKind;
  sectorId: string;
  otherId?: string;
  n: number;
}

export interface PilotResidentsState {
  transit: ResidentTransitEntry[];
  reputation: {
    allied: number;
    hostile: number;
  };
  /** Fractional carry for daily outside-refugee generation per base. */
  outsideRefugeeCarry?: Record<string, number>;
  /** Monthly counters for refugees refused or leaving the map (for news summary). */
  refusedMonth?: { allied: number; hostile: number };
  leftMapMonth?: { allied: number; hostile: number };
  /** P2-6b: Relocation orders (di dân) across both factions. */
  orders?: RelocationOrder[];
  /** P2-6b: Allied Bộ An dân auto toggle (optional; defaults to config.relocation.ministryAuto). */
  ministryAuto?: boolean;
  /** P2-6b: Last 100 resident & transport fleet log entries. */
  log?: ResidentsLogEntry[];
}

export interface BaseLifeLastPopMonth extends BaseLifePopMonthCounters {
  endPop?: number;
  monthIndex?: number;
}

export interface BaseLifeSecMonthCounters {
  patrolSorties: number;
  pirateSorties: number;
  wins: number;
  raided: number;
  lost: number;
  pirateUnanswered: number;
}

export interface BaseLifeLastNmMonth {
  mined: number;
  industry: number;
  loot: number;
  shared: number;
  spent: number;
  sold: number;
  month?: number;
}

export interface BaseBusyTransportFleet {
  orderId: string;
  untilDay: number;
}

export interface BaseLifeState {
  tier: number;
  pop: number;
  popCarry?: number;
  popMonth?: BaseLifePopMonthCounters;
  lastPopMonth?: BaseLifeLastPopMonth;
  supply: number;
  score: number;
  security?: number;
  secMonth?: BaseLifeSecMonthCounters;
  traits: string[];
  fund: number;
  fundWp?: number;
  nmStock?: number;
  lastNmMonth?: BaseLifeLastNmMonth;
  /** P2-7a: Last monthly GEAR production summary for UI. */
  lastGearMonth?: BaseLifeLastGearMonth;
  /** P2-3: Manual per-group tax rate overrides (0..100). */
  tax?: Partial<Record<BuildingJobGroup, number>>;
  /** P2-3: Government auto per-group tax rates (autoTaxMin..autoTaxMax). */
  taxAuto?: Partial<Record<BuildingJobGroup, number>>;
  /** P2-3: Base social welfare level % (0..maxLevelPct, default 100). */
  welfareLevelPct?: number;
  /** P2-3: True when chỉ huy manually set welfare level (auto government leaves it unchanged). */
  welfareManual?: boolean;
  /** P2-3: Last monthly jobs/tax/welfare summary for UI. */
  lastJobsMonth?: BaseLifeLastJobsMonth;
  /** P2-4: Resident happiness (0..100, drifts daily toward target). */
  happiness?: number;
  /** P2-4: Settled residents count (attached to this base). */
  settled?: number;
  /** P2-4: Non-settled resident cohorts by year (cohorts[0] = arrived this year). */
  cohorts?: number[];
  /** P2-4: Unrest residents (former settled residents after owner change). */
  unrest?: number;
  /** P2-4: One-time flag marking initial settled/cohorts/unrest split applied. */
  settledV1Applied?: boolean;
  /** P2-5: Optional per-base refugee policy state. */
  refugeePolicy?: BaseRefugeePolicyState;
  /** P2-6a: Active refugee camp population and metadata (optional). */
  camp?: BaseRefugeeCampState;
  /** P2-6a: Separate base social fund (CR, >= 0, optional). */
  socialFund?: number;
  /** P2-6a: Remaining yearly resident donation pool (CR, >= 0, optional). */
  socialFundPool?: number;
  /** P2-6a: World year index when socialFundPool was last initialized/reset (optional). */
  socialFundPoolYear?: number;
  /** P2-6a: Share of daily camp feeding cost paid from socialFund (0..100, default 70). */
  campSharePct?: number;
  /** P2-6a: True when chỉ huy manually set campSharePct. */
  campShareManual?: boolean;
  /** P2-12: Active social fund campaign on this base (optional). */
  socialFundCampaign?: BaseSocialFundCampaignState;
  /** P2-12: worldDay when the last social fund campaign started (for cooldown, optional). */
  lastSocialCampaignStartDay?: number;
  /** P2K: worldDay when this base's cruise missile is next ready to fire (optional). */
  cruiseReadyDay?: number;
  /** P2-12: Cumulative CR raised into socialFund tagged by campaign purpose (optional). */
  socialFundTags?: BaseSocialFundTags;
  /** P2-6b: Busy transport fleets assigned to relocation/lending/relay orders. */
  busyFleets?: BaseBusyTransportFleet[];
  battleMonth?: BaseLifeBattleMonthState;
  garrison: BaseLifeGarrisonState;
  support: BaseLifeGarrisonState;
  localSquad?: BaseLifeGarrisonState;
  patrolSquad?: BaseLifeGarrisonState;
  reservations?: ForceCommitReservation[];
  /** BR-11: worldDay when each destroyed spare GEAR slot in Bến GEAR dự phòng finishes repair. */
  spareDamagedUntil?: number[];
  buildings: BaseLifeBuildingState[];
  lastUpdateDay: number;
  lastPopMilestonePct?: number;
  buildsStarted?: number;
  autoRefill?: boolean;
  missions?: BaseMission[];
  intelUntil?: number;
  intelLv2Until?: number;
  effectRows?: BaseEffectRow[];
  /** BR-23: Rolling 30-day & 6-month base history (optional; old saves start empty). */
  history?: BaseLifeHistory;
  /** CAPITAL-1a: Set true at world creation on capital nodes when capitalScale.enabled is true. */
  capitalScaled?: boolean;
  /** CAPITAL-1a: Minimum MK index floor preserved even if the capital is captured. */
  mkFloor?: number;
  /** AUTO-BUILD-1b: Base government auto-build state & commander overrides (optional). */
  gov?: BaseLifeGovState;
  /** CV-MID-a: Dynamically adjusted home reserve percentage for chi viện (optional, computed daily). */
  chiVienKeepPct?: number;
  /** GEAR-ECON-ALL: Unified Kho GEAR buckets [{ level, count }] migrated from spare dock. */
  gearStock?: GearStockBucket[];
  /** GEAR-ECON-ALL: Base government auto buy/sell switch (default true). */
  gearMarketAuto?: boolean;
  /** GEAR-ECON-ALL: Manual % price override set by base government (0/undefined = auto). */
  gearPriceOverridePct?: number;
  /** EVENT3-ALL: Separate per-base event fund ("Quỹ tổ chức sự kiện"); may go negative. */
  eventFund?: number;
  /** FX-CV-FREE-ALL PART C: Civil force (freelancers) per-base state (optional). */
  freelancers?: BaseFreelancersState;
  /** EVENT3-ALL: Cumulative discount CR paid from eventFund during active shopping month. */
  shoppingDiscountUsedCr?: number;
  /** EVENT3-ALL: World day until which a building is paused by su_co_cong_trinh self-fix. */
  buildingPausedUntil?: Record<string, number>;
  /** EVENT3-ALL: World day until which welfare is locked to override pct (dinh_cong). */
  welfareOverrideUntil?: number;
  /** EVENT3-ALL: Temporary welfare override % (e.g. 200 during dinh_cong). */
  welfareOverridePct?: number;
}

/** P2-7a: Per-base monthly GEAR production summary (optional). */
export interface BaseLifeLastGearMonth {
  made: number;
  toGarrison: number;
  sent: number;
  sold: number;
  spentCr: number;
  spentNm: number;
  subsidy: number;
}

export type BaseGovPolicyId =
  | 'khan_cap'
  | 'tiet_kiem'
  | 'quoc_phong'
  | 'phat_trien';

export type BaseGovManualPolicyId =
  | 'phat_trien'
  | 'quoc_phong'
  | 'tiet_kiem'
  | 'khan_cap';

export type BaseGovPolicySource = 'emergency' | 'commander' | 'auto';

export type BaseGovEmergencyReason = 'attack' | 'siege_hp' | 'supply';

export type BaseGovPolicyChangeReason = BaseGovEmergencyReason | 'situation';

export interface BaseLifeGovManualOverride {
  policy?: BaseGovManualPolicyId;
  autoBuildOff?: boolean;
  untilDay: number;
}

export type BaseAidPriorityLevel =
  | 'khan_cap'
  | 'cao'
  | 'binh_thuong'
  | 'thap';

export interface BaseLifeGovState {
  autoBuild?: boolean;
  pinned?: string;
  pausedUntil?: Record<string, number>;
  lastCheckDay?: number;
  manual?: BaseLifeGovManualOverride;
  emergencyUntilDay?: number;
  emergencyReason?: BaseGovEmergencyReason;
  lastPolicy?: BaseGovPolicyId;
  lastPolicySource?: BaseGovPolicySource;
  policyChangedBy?: 'commander' | 'government';
  policyChangedReason?: BaseGovPolicyChangeReason;
  /** AUTO-BUILD-1e: Per-base monthly government counters (optional, absent = 0). */
  monthKey?: number;
  monthSpentCr?: number;
  monthAidCr?: number;
  aidAskCr?: number;
  shortCr?: number;
  /** P2-7b: Highest aid priority level received this month / currently requested & waiting start day. */
  monthAidLevel?: BaseAidPriorityLevel;
  aidAskLevel?: BaseAidPriorityLevel;
  aidWaitSinceDay?: number;
}

export interface GovMonthlyReportEntry {
  month: number;
  builds: number;
  spentCr: number;
  aids: number;
  aidCr: number;
  emergencies: number;
  reliefCr: number;
  waiting: number;
  bases?: number;
  /** P2-7b: Optional per-priority-level aid counts & CR totals for the month. */
  aidByLevel?: Partial<Record<BaseAidPriorityLevel, number>>;
  aidCrByLevel?: Partial<Record<BaseAidPriorityLevel, number>>;
}

export interface FactionGovAidMonthState {
  month: number;
  fundSnapshot: number;
  normalSpent: number;
  emergencySpent: number;
  buildingGrants: string[];
  reliefBases: string[];
}

export interface PilotGovAidState {
  allied?: FactionGovAidMonthState;
  hostile?: FactionGovAidMonthState;
  alliedBuiltSectors?: string[];
  alliedBuiltMonth?: number;
  lastReportedMonth?: number;
}

export interface BaseHistoryDayPoint {
  day: number;
  hpPct: number;
  shieldPct: number;
}

export interface BaseHistoryMonthPoint {
  month: number;
  crIn: number;
  crOut: number;
  wpIn: number;
}

export interface BaseLifeHistory {
  days: BaseHistoryDayPoint[];
  months: BaseHistoryMonthPoint[];
}

export type WorldNewsKind =
  | 'security_band'
  | 'pop_milestone'
  | 'supply_low'
  | 'skirmish'
  | 'raid'
  | 'garrison'
  | 'building'
  | 'economy'
  | 'mission'
  | 'managers'
  | 'policy'
  | 'enemy_leader'
  | 'intel'
  | 'world_level'
  | 'capture'
  | 'takeover'
  | 'nation_buff'
  | 'guardian_killed'
  | 'fleet'
  | 'trade'
  | 'world_op'
  | 'residents'
  | 'cruise_missile'
  | 'convoy'
  | 'fleet_event'
  | 'gear_shipment'
  | 'event3'
  | 'world_fx'
  | 'base_reinforce'
  | 'freelancer';

export interface WorldNewsEntry {
  day: number;
  kind: WorldNewsKind;
  sectorId: string;
  otherId?: string;
  params?: Record<string, string | number | boolean>;
}

export type BaseBuffId =
  | 'canh_giac'
  | 'si_khi'
  | 'cong_su'
  | 'tiep_te'
  | 'hau_thuan'
  | 'tuan_phong'
  | 'truy_quet'
  | 'tang_vien'
  | string;

export type BaseBuffSource =
  | 'player'
  | 'npc_clash'
  | 'raid'
  | 'pirate'
  | 'auto'
  | 'chi_vien'
  | 'aid'
  | 'neighbour_lost'
  | 'siege';

export type BaseBuffOutcome = 'win' | 'draw' | 'lose';

export type BaseBuffStatKey =
  | 'maxHpPct'
  | 'maxShieldPct'
  | 'defPct'
  | 'atkPct'
  | 'evaPct'
  | 'shieldRegenPct'
  | 'spStartPct'
  | 'healPct'
  | 'shipsPer3Ranks'
  | 'speedPct'
  | 'damageVsPiratePct'
  | 'pirateCreditPct';

export type BaseBuffBattleKind = BattleKind | 'pirate';

export interface BaseBuffStatPerRank {
  stat: BaseBuffStatKey;
  value: number;
}

export interface BaseBuffGainConfig {
  win?: number;
  draw?: number;
  lose?: number;
  trigger?: number;
}

export interface BaseBuffRowConfig {
  id: BaseBuffId;
  nameVi: string;
  nameEn: string;
  icon: string;
  enabled: boolean;
  gain: BaseBuffGainConfig;
  perRank: BaseBuffStatPerRank[];
  kinds: BaseBuffBattleKind[];
  rankMax: number;
  idleMonths: number;
}

export type TangVienSide = 'allied' | 'hostile' | 'pirate';

export interface TangVienConfig {
  enabled: boolean;
  maxStacks: number;
  gearMin: number;
  gearMax: number;
}

export interface BaseBuffsConfig {
  switchOn: boolean;
  npcRankFactor: number;
  buffs: BaseBuffRowConfig[];
  tangVien?: TangVienConfig;
}

export interface BaseBuffMonthLogEntry {
  day: number;
  source: BaseBuffSource;
  outcome?: BaseBuffOutcome;
  delta: number;
}

export interface BaseBuffDecayInfo {
  from: number;
  to: number;
}

export interface BaseBuffStateEntry {
  rank: number;
  idle: number;
  monthLog: BaseBuffMonthLogEntry[];
  decay?: BaseBuffDecayInfo;
}

export type BaseBuffsMap = Record<string, BaseBuffStateEntry>;

export interface BaseTangVienLogEntry {
  day: number;
  source: BaseBuffSource;
  battleKind?: BaseBuffBattleKind;
  winnerSide: TangVienSide;
  loserSide: TangVienSide;
  delta: number;
}

export interface BaseTangVienState {
  stacks: Partial<Record<TangVienSide, number>>;
  monthLog: BaseTangVienLogEntry[];
}

export interface BaseCaptureLostConfig {
  buildingsPct: number;
  fundCrPct: number;
  fundWpPct: number;
  popPct: number;
}

export interface BaseCaptureTakeoverConfig {
  switchOn: boolean;
  startHpPct: number;
  startShieldPct: number;
  days: number;
  regenPctPerDay: number;
  steps: number;
  chargePct: number;
  autoUsePct: number;
  defPct: number;
  evaPct: number;
}

export interface BaseCaptureConfig {
  switchOn: boolean;
  lost: BaseCaptureLostConfig;
  lootToCapturerPct: number;
  evacuationPct: number;
  takeover: BaseCaptureTakeoverConfig;
}

export interface BaseTakeoverState {
  faction: BaseFaction;
  startDay: number;
  stepsUsed: number;
  lastTickDay?: number;
}

export type ForceCommitGroupId = 'local' | 'garrison' | 'orbital' | 'patrol';
export type ForceCommitRowId = ForceCommitGroupId | 'fleet';
export type ForceCommitColumnId = 'defend' | 'assault' | 'patrol' | 'pirate';
export type ForceCommitLayerSource =
  | 'admin'
  | 'nation'
  | 'base'
  | 'commander'
  | 'fleet';

export interface ForceCommitRow {
  defend: number;
  assault: number;
  patrol: number;
  pirate: number;
}

export type ForceCommitMatrix = Record<ForceCommitRowId, ForceCommitRow>;

export interface ForceCommitManagerAutoConfig {
  enabled?: boolean;
  besiegedAvgPct: number;
  shiftPoints: number;
}

export type AssaultSizeRule = 'A' | 'B' | 'C';

export interface ForceCommitMusterConfig {
  dialogOn: boolean;
  assaultRule: AssaultSizeRule;
  assaultAllyPct: number;
  bigBaseTypes: BaseType[];
  applyToEnemyAttack: boolean;
}

export interface ForceCommitConfig {
  switchOn: boolean;
  rowBudget: number;
  rows: ForceCommitMatrix;
  managerAuto: ForceCommitManagerAutoConfig;
  fillOrder: ForceCommitRowId[];
  patrolBase: number;
  patrolPer5Levels: number;
  patrolPerMk: number;
  fixedSizeAllyPct?: number;
  muster?: ForceCommitMusterConfig;
  /** FX-CV-FREE-ALL PART C: Civil force row (own budget 300%, each cell 0-90). */
  civilRowBudget?: number;
  civilRow?: ForceCommitRow;
}

export interface GearRecoveryConfig {
  switchOn: boolean;
  repairDays: number;
  pilotRestDays: number;
  spareStatPct: number;
}

export interface AutoMissionsConfig {
  switchOn: boolean;
  autoPatrolEveryDays: number;
  rounds: number;
  hoursPerRound: number;
  lossPctLoser: number;
  lossPctWinner: number;
  defaultAutoPatrolOn: boolean;
  baseLeadGear?: number;
}

export type AutoOrderKind = 'patrol' | 'pirate';
export type AutoOrderSetBy = 'default' | 'commander' | 'manager';

export interface BaseAutoOrderEntry {
  on: boolean;
  untilDay: number | null;
  setBy: AutoOrderSetBy;
}

export interface BaseAutoOrdersState {
  patrol: BaseAutoOrderEntry;
  pirate: BaseAutoOrderEntry;
  lastAutoPatrolDay?: number;
}

export type AutoMissionKind = 'patrol' | 'pirate' | 'mission';

export interface AutoMissionCommittedGroup {
  group: ForceCommitGroupId;
  regularCount: number;
  spareCount: number;
  total: number;
}

export interface AutoMissionFleetGroup {
  fleetId: string;
  count: number;
  kind?: FleetKind;
}

export interface AutoMissionRun {
  id: string;
  sectorId: string;
  faction: 'allied' | 'hostile';
  kind: AutoMissionKind;
  sourceId?: string | null;
  missionKind?: BaseMissionKind;
  forceRef: string;
  committedGroups: AutoMissionCommittedGroup[];
  /** CMDR-1d: Helper fleets that lent GEAR to this auto run (reserved until run ends or player joins). */
  fleetGroups?: AutoMissionFleetGroup[];
  /** CMDR-1d: Commander fleet GEAR sent on this run (optional, for UI attribution). */
  cmdrGearSent?: number;
  /** CMDR-1d: Total GEAR sent on our side on this run (optional, for UI attribution). */
  totalGearSent?: number;
  /** CMDR-1d: Estimated commander fleet kills on this run (optional, when tracked). */
  cmdrKills?: number;
  /** CMDR-1d3: Commander wallet payout recorded for this run (optional). */
  paidCr?: number;
  paidWp?: number;
  paidExp?: number;
  /** CMDR-SELF-1: Commander fleet id when this run was started by a fleet fighting on its own ("Tự đánh"). */
  selfFleetId?: string;
  ourStart: number;
  enemyStart: number;
  enemyLevel: number;
  rewardMult: number;
  won: boolean;
  ourTotalLosses: number;
  enemyTotalLosses: number;
  round: number;
  rounds: number;
  hoursPerRound: number;
  startedAtWorldDay: number;
  nextRoundWorldDay: number;
  ourLeft: number;
  enemyLeft: number;
  startedDay: number;
}

export interface AutoRunViewItem {
  id: string;
  sectorId: string;
  kind: AutoMissionKind;
  ourStart: number;
  enemyStart: number;
  round: number;
  rounds: number;
  ourLeft: number;
  enemyLeft: number;
  outcome?: 'win' | 'loss';
}

export interface AutoJoinBattleOverride {
  remainingAllies: number;
  remainingEnemies: number;
  enemyLevel: number;
  committedGroups: AutoMissionCommittedGroup[];
  /** CMDR-1d: Helper fleets lent to the cancelled auto run (spawn as that fleet's units on join). */
  fleetGroups?: AutoMissionFleetGroup[];
}

export interface NationForceCommitOverride {
  rows?: Partial<Record<ForceCommitRowId, ForceCommitRow>>;
  civilRow?: ForceCommitRow;
  setBy: 'council' | 'commander';
}

export interface BaseForceCommitManagerAutoOverride {
  enabled?: boolean;
  besiegedAvgPct?: number;
  shiftPoints?: number;
}

export interface BaseForceCommitOverride {
  rows?: Partial<Record<ForceCommitRowId, ForceCommitRow>>;
  civilRow?: ForceCommitRow;
  setBy?: 'manager' | 'commander';
  managerShiftActive?: boolean;
  managerAuto?: BaseForceCommitManagerAutoOverride;
  fillOrder?: ForceCommitRowId[];
  fillPct?: Partial<Record<ForceCommitRowId, number>>;
}

export interface ForceCommitReservation {
  ref: string;
  group: ForceCommitGroupId;
  count: number;
}

export interface BaseAutoRunHistoryEntry {
  day: number;
  kind: AutoMissionKind;
  missionKind?: BaseMissionKind;
  won: boolean;
  shipsLost: number;
  baseCr: number;
  /** CMDR-1d: Optional commander fleet attribution recorded per run. */
  cmdrGearSent?: number;
  totalGearSent?: number;
  cmdrKills?: number;
  /** CMDR-1d3: Optional commander wallet payout recorded per run. */
  paidCr?: number;
  paidWp?: number;
  paidExp?: number;
}

export interface BaseRuntimeState {
  faction: BaseFaction;
  status: BaseStatus;
  repairMonthsRemaining: number; // 0 when operational/damaged, 1..2 when repairing
  underAttack: boolean;
  attackCountdownMonths: number; // >0 when underAttack
  attackFromSectorId: string | null;
  raidDeadlineDay?: number;
  /** STORY-1a: Raid spawned by a WorldOp (`tong_tan_cong` / `phan_cong`) does not count toward `computeRaidCap`. */
  raidFromWorldOp?: boolean;
  /** EVENT2-A: Assembled force count shown on enemy counter-attack (`phan_cong`) raids. */
  raidForceCount?: number;
  siegeShield?: number;
  siegeHp?: number;
  siegeMaxSnapshot?: {
    hp: number;
    shield: number;
  };
  lastAttackedMonth?: number;
  lastRepairHpMonth?: number;
  lastRepairShieldMonth?: number;
  life?: BaseLifeState;
  buffs?: BaseBuffsMap;
  tangVien?: BaseTangVienState;
  takeover?: BaseTakeoverState;
  forceCommit?: BaseForceCommitOverride;
  autoOrders?: BaseAutoOrdersState;
  autoRunHistory?: BaseAutoRunHistoryEntry[];
  /** CMDR-1d: Optional per-base override (%) of ready GEAR kept home when helper fleets cover auto missions (0-100). */
  keepHomePct?: number;
  /** CMDR-1d: Optional per-base cap on GEAR lent by helper fleets per auto mission (null/undefined = no cap). */
  helpMaxGear?: number | null;
  /** CMDR-1d2: Optional per-base commander help mode ('ask' | 'auto' | 'never'; undefined = config helpMode). */
  cmdrHelp?: CommanderBaseHelpMode;
  /** CMDR-1d2: Optional worldDay until which this base will not re-ask for commander help after reject/expiry. */
  cmdrHelpRetryAfterDay?: number;
}

export interface HiredWingmanBuff {
  callsign: string;
  classId: MechClassId;
  bonusLevel: number;
  sourceSectorId: string;
}

export interface BonusMissionState {
  id: string;
  sourceSectorId: string;
  targetSectorId: string;
  rewardCredits: number;
  rewardWarPoints: number;
  completed: boolean;
}

export interface SectorDefinition {
  id: string;
  name: string;
  regionCode: string;
  baseType: BaseType;
  baseTypeVariant?: string;
  tokenShape: BaseTokenShape;
  baseLevel: number;
  initialFaction: BaseFaction;
  mapPos: { x: number; y: number };
  difficulty: SectorDifficulty;
  levelOffset: number;
  squadSize: BattleSize;
  sizeRange?: SectorSizeRange;
  enemyCount: number;
  hasBoss: boolean;
  expMultiplier: number;
  creditsMultiplier: number;
  monthlyCredits: number;
  monthlyWarPoints: number;
  repairCost: number;
  repairMonths: 1 | 2;
  npcs: BaseNpcRole[];
  alliedGarrison: GarrisonShipSpec[];
  hostileGarrison: GarrisonShipSpec[];
  description: string;
}

export interface MapBounds {
  width: number;
  height: number;
}

export interface MapInitialRaid {
  target: string;
  from: string;
  months: number;
}

export interface MapBaseTypeMeta {
  battleSize: BattleSize;
  tokenShape: BaseTokenShape;
}

export interface MapPackDefinition {
  schemaVersion: number;
  mapId: string;
  nameVi: string;
  nameEn: string;
  bounds: MapBounds;
  defaultSelectedNodeId: string;
  initialRaid: MapInitialRaid | null;
  baseTypes: Record<BaseType, MapBaseTypeMeta>;
  nodes: SectorDefinition[];
  lanes: MapLaneDefinition[];
  enemyFactionName?: string;
  worldSeed?: string;
  requestedStartLayers?: number;
}

export type EquipmentSlot =
  | 'main_weapon'
  | 'sub_weapon'
  | 'armor'
  | 'engine'
  | 'cpu'
  | 'accessory'
  | 'radar'
  | 'module';

export type PaperDollSlot = Exclude<EquipmentSlot, 'module'>;

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface ItemSpecialTraits {
  critBonusPct?: number;
  armorPiercePct?: number;
  splashPct?: number;
  spRegenPerTurn?: number;
  evasionMod?: number;
  longRange?: boolean;
  accuracyPct?: number;
  detectStealth?: boolean;
}

export type ItemRegistryTag = 'sys' | (string & {});

export interface ItemTemplate {
  id: string;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  slot: EquipmentSlot;
  tier: number; // 1 to 4
  requiredLevel: number;
  classRestriction: MechClassId | null;
  basePrice: number;
  primaryStat: StatKey;
  primaryRange: [number, number];
  secondaryStat?: StatKey;
  secondaryRange?: [number, number];
  affixPool: StatKey[];
  specialTraits?: ItemSpecialTraits;
  registryTag?: ItemRegistryTag;
}

export interface ItemAffix {
  stat: StatKey;
  value: number;
  suffixId: string;
}

export interface ItemInstance {
  instanceId: string;
  templateId: string;
  slot: EquipmentSlot;
  tier: number;
  requiredLevel: number;
  classRestriction: MechClassId | null;
  rarity: ItemRarity;
  rolledBaseStats: Partial<StatBlock>;
  affixes: ItemAffix[];
  suffixId: string | null;
  rollQuality: number; // 0 to 100
  price: number;
  enchantLevel: number; // 0 to 10
  specialTraits?: ItemSpecialTraits;
  registryTag?: ItemRegistryTag;
  isStarter?: boolean;
  locked?: boolean;
  favorited?: boolean;
  isNew?: boolean;
  obtainedAt?: number;
}

export interface ShopItemListing extends ItemInstance {
  soldOut?: boolean;
}

export interface SupplyShopListing {
  templateId: string;
  remaining: number;
}

export interface SupplyShopWpListing {
  slotId: string;
  templateId: string;
  remaining: number;
}

export interface SupplyShopRefreshState {
  used: number;
}

export interface CrateShopSideConfig {
  chancePct: number;
  maxSlots: number;
  maxPerSlot: number;
  price: number;
}

export interface CrateShopPriceFactorConfig {
  enabled: boolean;
  creditPct: number;
}

export interface CrateShopConfig {
  wp: CrateShopSideConfig;
  credit: CrateShopSideConfig;
  priceFactor?: CrateShopPriceFactorConfig;
}

export interface CrateShopListing {
  slotId: string;
  remaining: number;
}

export type VoucherKind = 'credit' | 'exp';

export type VoucherWeightMode = 'perType' | 'tierDecay';

export interface VoucherDef {
  id: string;
  kind: VoucherKind;
  value: number;
  system?: boolean;
  weight?: number;
  maxStock?: number;
}

export interface VoucherOverride {
  weight?: number;
  maxStock?: number;
}

export interface VoucherConfig {
  creditPerWp: number;
  expPerWp: number;
  mode: VoucherWeightMode;
  baseWeight: number;
  tierDecayPct: number;
  typesPerRoll: number;
  overrides: Record<string, VoucherOverride>;
  custom: VoucherDef[];
}

export interface VoucherShopListing {
  voucherId: string;
  remaining: number;
}

export type ValueCardShopKind = 'credit' | 'wp';
export type ValueCardAmountRange = [number, number];
export type ValueCardRangeTuple5 = [
  ValueCardAmountRange,
  ValueCardAmountRange,
  ValueCardAmountRange,
  ValueCardAmountRange,
  ValueCardAmountRange,
];

export interface ValueCardShopConfig {
  enabled: boolean;
  creditShop: {
    baseRatePct: number;
    stepFactor: number;
    minRatePct: number;
    sellsExp: boolean;
    sellsCredit: boolean;
  };
  wpShop: {
    rateMult: number;
    sellsExp: boolean;
    sellsCredit: boolean;
  };
  amountCredit: ValueCardRangeTuple5;
  amountWp: ValueCardRangeTuple5;
  expPriceWp: TierTuple5;
  creditPerWp: number;
  creditCardPremiumPct: number;
}

export interface ValueCardShopListing {
  cardId: string;
  remaining: number;
}

export type ConsumableKind =
  | 'equipment_crate'
  | 'enchant_stone'
  | 'respec_token'
  | 'exp_boost'
  | 'battle_supply'
  | 'supply_crate'
  | 'buff_card'
  | 'skill_chest_active'
  | 'skill_chest_passive'
  | 'mystery_box';

export type BuffCardKind =
  | 'exp'
  | 'max_hp'
  | 'max_shield'
  | 'max_sp'
  | 'attack'
  | 'defense'
  | 'dodge';

export interface ActiveBuffEntry {
  tier: number;
  battles: number;
}

export interface BuffCardsShopConfig {
  baseRatePct: number;
  decayPctPerTier: number;
  minRatePct: number;
}

export interface BuffCardsConfig {
  battlesPerCard: number;
  maxStackBattles: number;
  tiers: Record<BuffCardKind, number[]>;
  wpPrice: Record<BuffCardKind, number[]>;
  priceMult: number;
  shop: BuffCardsShopConfig;
}

export type NpcBuffCardKind = Exclude<BuffCardKind, 'exp'>;

export interface NpcBuffCardsConfig {
  enabled: boolean;
  allyChancePct: number;
  enemyChancePct: number;
  minLevel: number;
  maxTier: number;
  levelPerTier: number;
  maxKindsPerUnit: number;
  includeBoss: boolean;
  includeStructure: boolean;
  kinds: Record<NpcBuffCardKind, boolean>;
}

export type SupplyFamily = 'hp_kit' | 'shield_kit' | 'sp_kit' | 'buff' | 'utility';

export type SupplyEffectKind =
  | 'heal_hp_pct'
  | 'restore_shield_pct'
  | 'restore_sp_pct'
  | 'heal_hp'
  | 'restore_shield'
  | 'restore_sp'
  | 'reveal_stealth_front'
  | 'reset_cooldowns'
  | 'cleanse_debuffs'
  | 'grant_dodge'
  | 'grant_speed_pct'
  | 'grant_attack_pct'
  | 'grant_defense_pct'
  | 'grant_crit_pct';

export interface SupplyEffect {
  kind: SupplyEffectKind;
  value: number;
  durationRounds?: number;
}

export interface SupplyTemplate {
  id: string;
  family: SupplyFamily;
  tier: 1 | 2 | 3 | 4 | 5;
  unlockLevel: number;
  iconId: string;
  effects: SupplyEffect[];
  cooldownTurns: number;
  perBattleLimit: number;
  priceOverride?: number;
  registryTag: 'sys' | 'mods';
}

export interface BattleSupplyUnitState {
  usedThisTurn: number;
  usedCountsByTemplate: Record<string, number>;
  cooldownsByTemplate: Record<string, number>;
  stockByTemplate?: Record<string, number>;
}

export interface ConsumableItem {
  id: string;
  kind: ConsumableKind;
  quantity: number;
  templateId?: string;
  cardId?: string;
  buffKind?: BuffCardKind;
  tier?: number;
  slot?: EquipmentSlot;
  minRarity?: ItemRarity;
  bonusPct?: number;
  battlesCount?: number;
}

export interface WpMarketOffer {
  id: string;
  kind: ConsumableKind;
  wpCost: number;
  soldOut: boolean;
  cardId?: string;
  buffKind?: BuffCardKind;
  tier?: number;
  slot?: EquipmentSlot;
  minRarity?: ItemRarity;
  bonusPct?: number;
  battlesCount?: number;
  boxRowId?: string;
  stock?: number;
}

export type InventorySlotFilter =
  | EquipmentSlot
  | 'all'
  | 'consumables'
  | 'supplies'
  | 'chests'
  | 'cards';

export type InventoryUsabilityFilter = 'all' | 'selected_gear' | 'any_gear';

export type InventorySortKey =
  | 'newest'
  | 'level'
  | 'rarity'
  | 'tier'
  | 'rollQuality'
  | 'sellValue'
  | 'powerScore'
  | 'name';

export type InventorySortDirection = 'asc' | 'desc';

export interface InventoryFilterState {
  search: string;
  slot: InventorySlotFilter;
  rarities: ItemRarity[];
  tiers: number[];
  minLevel: number | null;
  maxLevel: number | null;
  usability: InventoryUsabilityFilter;
  minQuality: number;
  maxQuality: number;
  onlyUpgrades: boolean;
  lockedOnly: boolean;
  newOnly: boolean;
  sortBy: InventorySortKey;
  sortDir: InventorySortDirection;
  pinEquippedFirst: boolean;
}

export type QuickSellPresetId =
  | 'sell_common'
  | 'sell_below_level'
  | 'sell_worse_than_equipped';

export interface QuickSellFilterConfig {
  maxRarity: ItemRarity | null;
  maxTier: number | null;
  maxRequiredLevel: number | null;
  belowEquippedLevel: boolean;
  maxSellValue: number | null;
  maxRollQuality: number | null;
  worseThanEquipped: boolean;
  worseThanEquippedScope: 'selected' | 'any_owned';
}

export interface QuickSellUndoState {
  soldItems: ItemInstance[];
  totalCredits: number;
  soldAt: number;
  soldFromWarehouseIds?: string[];
}

export type ModuleFamily = 'stat' | 'trait' | 'skill';

export type ModuleTraitKey =
  | 'critBonusPct'
  | 'armorPiercePct'
  | 'spRegenPerTurn'
  | 'accuracyPct';

export interface ModuleTemplate {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  iconId: string;
  family: ModuleFamily;
  tier: 1 | 2 | 3 | 4;
  requiredLevel: number;
  effectKey: StatKey | ModuleTraitKey | string;
  value: number;
  skillId?: string;
  registryTag: 'sys' | 'mods';
}

export type ExtenderEquipFailureReason =
  | 'socket_locked'
  | 'level_too_low'
  | 'not_module'
  | 'same_effect'
  | 'skill_limit'
  | 'in_other_gear';

export type EquippedSlotIds = Record<PaperDollSlot, string | null>;

export interface EquipValidationResult {
  canEquip: boolean;
  missingLevel: number | null;
  requiredClass: MechClassId | null;
  equippedOnOtherGear: MechClassId | null;
}

export type EnchantResultCode =
  | 'max_level'
  | 'not_enchantable'
  | 'insufficient_credits'
  | 'success'
  | 'failed';

export interface EnchantAttemptResult {
  attempted: boolean;
  success: boolean;
  code: EnchantResultCode;
  instanceId: string;
  templateId: string;
  previousLevel: number;
  newLevel: number;
  creditsSpent: number;
  successRate: number;
}

export type TacticsConditionKind =
  | 'always'
  | 'my_hp_below'
  | 'my_shield_zero'
  | 'my_sp_gte'
  | 'my_sp_pct_gte'
  | 'my_sp_lt'
  | 'any_ally_hp_below'
  | 'any_ally_has_debuff'
  | 'enemy_count_gte'
  | 'target_has_shield'
  | 'target_hp_below'
  | 'any_enemy_stealthed'
  | 'round_eq'
  | 'first_round'
  | 'boss_present'
  | 'my_buff_not_active'
  | 'skill_off_cooldown';

export type TacticsTargetSelector =
  | 'lowest_hp_enemy'
  | 'highest_hp_enemy'
  | 'highest_atk_enemy'
  | 'fastest_enemy'
  | 'enemy_support_first'
  | 'enemy_sniper_first'
  | 'front_row_first'
  | 'back_row_first'
  | 'random_enemy'
  | 'same_as_last_turn'
  | 'self'
  | 'lowest_hp_ally'
  | 'all_allies';

export interface TacticsCondition {
  kind: TacticsConditionKind;
  value?: number; // percentage (0..100), SP amount, enemy count, or round number
  buffType?: StatusEffectType; // used by my_buff_not_active
  skillId?: string; // used by skill_off_cooldown
}

export interface TacticsActionSpec {
  type: ActionType;
  skillId?: string;
}

export interface TacticsRule {
  id: string;
  enabled: boolean;
  condition: TacticsCondition;
  action: TacticsActionSpec;
  targetSelector: TacticsTargetSelector;
}

export interface AutoSafetyConfig {
  stopOnLowHpEnabled: boolean;
  stopOnLowHpPct: number; // default 25
  stopOnEliteReady: boolean;
  stopOnBossPresent: boolean;
  autoRetreatLowHpEnabled: boolean; // OFF by default
  autoRetreatLowHpPct: number; // default 15
}

export type TacticsPresetId =
  | 'class_default'
  | 'balanced'
  | 'focus_weak'
  | 'defensive';

export type SimpleTacticsPresetId =
  | 'balanced'
  | 'aggressive'
  | 'defensive'
  | 'support_team'
  | 'save_sp';

export type SimpleTargetPref =
  | 'weakest'
  | 'strongest'
  | 'support_first'
  | 'sniper_first'
  | 'front_row';

export type SimpleSkillUsage = 'always' | 'save_sp_50' | 'needed_only';

export type SimpleLowHpAction = 'defend' | 'heal' | 'retreat' | 'nothing';

export type SimpleElitePolicy = 'immediate' | 'boss_only' | 'off';

export type LidarAutoMode = 'smart' | 'fixed';

export interface LidarAutoConfig {
  enabled: boolean;
  mode: LidarAutoMode;
  minSpPct: number; // default 50 (0..100)
}

export type FluxAutoMode = 'smart' | 'fixed';

export interface FluxAutoConfig {
  enabled: boolean;
  mode: FluxAutoMode;
  allySpBelowPct: number; // default 25 (0..100)
  keepSelfPct: number; // default 50 (0..100)
}

export interface AutoSuppliesConfig {
  enabled: boolean;
  hpBelowPct: number; // default 35 (5..90)
  shieldBelowPct: number; // default 25 (5..90)
  spBelowPct: number; // default 20 (5..90)
  buffAtStart: boolean; // default true (stored for CS5)
}

export interface SimpleTacticsConfig {
  presetId: SimpleTacticsPresetId;
  preferredTarget: SimpleTargetPref;
  skillUsage: SimpleSkillUsage;
  lowHpThresholdPct: number; // default 35 (10..80)
  lowHpAction: SimpleLowHpAction;
  elitePolicy: SimpleElitePolicy;
  prioritySkillIds: string[]; // up to MAX_PRIORITY_SKILLS skill IDs from equipped bar (A > B > C ...)
  lidarAuto?: LidarAutoConfig;
  fluxAuto?: FluxAutoConfig;
  autoSupplies?: AutoSuppliesConfig;
}

export type TacticsMode = 'simple' | 'custom';

export interface GearTacticsProfile {
  mode?: TacticsMode;
  simple?: SimpleTacticsConfig;
  rules: TacticsRule[];
  safety: AutoSafetyConfig;
}

export type AutoRepeatLimit = 1 | 5 | 10 | 20 | 'infinite' | 'until_capture';

export type BattleKind =
  | 'assault'
  | 'defend'
  | 'patrol'
  | 'mission'
  | 'event'
  | 'raid';

export interface MusterRow {
  sectorId: string;
  group: ForceCommitRowId;
  fleetId?: string;
  /** CMDR-1c: True when this muster row represents a commander escort fleet. */
  escort?: boolean;
  count: number;
}

export interface MusterOrder {
  targetSectorId: string;
  rows: MusterRow[];
}

export interface LaunchBattleOptions {
  kind?: BattleKind;
  sourceId?: string | null;
  muster?: MusterOrder;
  /** CMDR-1c: Optional exact escort GEAR count for this battle (0 = no escort). */
  escortCount?: number;
  /** CMDR-1e: Optional commander GEAR pick count (posted at sectorId + escort if chỉ huy is there). */
  cmdrPick?: number;
}

export type AutoStopReason =
  | 'completed'
  | 'defeat'
  | 'defeat_streak'
  | 'retreat'
  | 'low_hp'
  | 'elite_ready'
  | 'boss_present'
  | 'auto_retreat'
  | 'inventory_full'
  | 'node_not_contested'
  | 'source_inactive'
  | 'cancelled'
  | 'manual_stop';

export type AutoRepeatDefeatRule =
  | 'stop_immediately'
  | 'stop_after_n'
  | 'never_stop';

export interface AutoRepeatSession {
  active: boolean;
  limit: AutoRepeatLimit;
  sectorId: string;
  kind?: BattleKind;
  sourceId?: string | null;
  muster?: MusterOrder;
  /** CMDR-1c: Preserved manual escortCount across auto-repeat runs. */
  escortCount?: number;
  /** CMDR-1e: Preserved manual cmdrPick across auto-repeat runs. */
  cmdrPick?: number;
  completedRuns: number;
  wins: number;
  consecutiveDefeats?: number;
  defeatStreakLimit?: number;
  totalExp: number;
  totalCredits: number;
  totalWarPoints: number;
  totalDrops: ItemInstance[];
  stopReason: AutoStopReason | null;
}

export interface AutoRepeatRunToast {
  id: string;
  runNumber: number;
  outcome: 'victory' | 'defeat';
  expGained: number;
  creditsGained: number;
  warPointsGained: number;
  lootCount: number;
}

export type TeamColorRole = 'me' | 'ally' | 'enemy' | 'boss';

export interface TurnQueueEntry {
  unitId: string;
  name: string;
  level: number;
  classId: MechClassId;
  side: CombatSide;
  isPlayer: boolean;
  isBoss: boolean;
  teamRole: TeamColorRole;
  effectiveSpeed: number;
  baseSpeed: number;
  isSlowed: boolean;
  isSpeedBoosted: boolean;
  phase: 'current' | 'upcoming' | 'next_round';
}

export interface TurnQueueView {
  round: number;
  current: TurnQueueEntry[];
  next: TurnQueueEntry[];
}

export interface GearUnit {
  classId: MechClassId;
  owned: boolean;
  level: number;
  exp: number;
  unspentPoints: number;
  allocatedPoints: StatBlock;
  equipped: EquippedSlotIds;
  skillLevels: Record<string, number>; // learned skillId -> 1..20
  equippedSkillBar: string[]; // up to 6 active skills (class + general only)
  equippedPassives?: string[]; // equipped passive skillIds (up to unlocked slots)
  supplyLoadout: string[]; // battle supply templateIds equipped for battle
  extenders?: (string | null)[]; // 5 extender module slot ids (null = empty)
  tactics: GearTacticsProfile;
  battlesWon: number;
  battlesFought: number;
}

export type WorldClockSpeedMode = 'fast' | 'normal' | 'slow' | 'custom';

export interface WorldClockState {
  worldDay: number;
  lastTickAt: number | null;
  speedMode: WorldClockSpeedMode;
  secondsPerDay: number;
  paused: boolean;
  nextMonthAtDay?: number | null;
  lastSimDay?: number | null;
}

export interface WorldTimeConfig {
  monthSeconds: number;
  daysPerMonth: number;
  maxCatchUpDays: number;
  maxMonthsPerTick: number;
  pauseInBattle: boolean;
  tickSeconds: number;
  startYear?: number;
  calendarV2?: boolean;
}

export interface PilotAccount {
  name: string;
  credits: number;
  warPoints: number;
  ownedOpeningCards: string[];
  inventory: ItemInstance[];
  warehouse: ItemInstance[];
  worldClock: WorldClockState;
  gears: Record<MechClassId, GearUnit>;
  activeGearId: MechClassId;
  unlockedSectorIds: string[];
  capturedSectorIds: string[];
  campaignMonth: number;
  baseStates: Record<string, BaseRuntimeState>;
  hiredWingman: HiredWingmanBuff | null;
  engineerShieldBoost: boolean;
  activeBonusMission: BonusMissionState | null;
  consumables?: ConsumableItem[];
  activeExpBoostBattles?: number;
  activeEnchantBonusPct?: number;
  squadFormation?: SquadFormationUnit[];
  formationCustomized?: boolean;
  pirateIncidents?: PirateIncident[];
  tradeRoutes?: PilotTradeRoutesState;
  storyteller?: PilotStorytellerState;
  worldFxOps?: WorldOp[];
  /** FX-CV-FREE-ALL PART B: Active base reinforcement transfers & stationed lots (both factions). */
  baseReinforcements?: BaseReinforcementLot[];
  /** FX-CV-FREE-ALL PART C: Civil force job board openings & transit lots (both factions). */
  civilForce?: PilotCivilForceState;
  /** EVENT2-A: Active & recent supply convoys (both factions). */
  supplyConvoys?: SupplyConvoy[];
  /** EVENT2-B/C: Active & recent fleet events (Pirate Season, Mothership, custom rows). */
  fleetEvents?: PilotFleetEventsState;
  /** GEAR-ECON-ALL: Active & recent GEAR shipments (both factions). */
  gearShipments?: GearShipment[];
  /** GEAR-ECON-ALL: Manual % price override set by council for allied GEAR market. */
  nationGearPriceOverridePct?: number;
  /** GEAR-ECON-ALL: Manual % price override for hostile GEAR market (faction parity). */
  enemyNationGearPriceOverridePct?: number;
  sectorSupply?: Record<string, number>;
  vouchers?: Record<string, number>;
  cards?: Record<string, number>;
  buffCards?: Record<string, number>;
  medals?: Partial<Record<MedalId, number>>;
  activeBuffs?: Partial<Record<BuffCardKind, ActiveBuffEntry>>;
  starterEventGranted?: string[];
  eventState?: Record<string, PilotEventStateEntry>;
  /** EVENT3-ALL: Active/recent 3-layer event instances (world / nation / base). */
  eventInstances?: EventInstance[];
  /** EVENT3-ALL: Cooldown tracker mapping key (e.g. faction:rowId or sectorId:rowId) -> last startDay. */
  eventCooldowns?: Record<string, number>;
  /** EVENT3-ALL: Bases lost in current world month per faction (for ung_ho_tien_tuyen). */
  eventMonthlyLosses?: { month: number; allied: number; hostile: number };
  /** EVENT3-ALL: Last world month index where random world/base events rolled. */
  eventLastRollMonth?: number;
  /** EVENT3-ALL: Last world year index where yearly nation events rolled. */
  eventLastRollYear?: number;
  /** EVENT3-ALL: Last world month index where council proposed a nation event. */
  eventLastCouncilMonth?: number;
  nationFund?: number;
  nationWp?: number;
  nationInitApplied?: boolean;
  coreBuildingsV2Applied?: boolean;
  tramVanTaiV2Applied?: boolean;
  wpExchange?: PilotWpExchangeState;
  worldNews?: WorldNewsEntry[];
  managers?: PilotManagersState;
  nationInbox?: PilotNationInboxState;
  nationWithdraw?: PilotNationWithdrawState;
  nationLedger?: NationLedgerEntry[];
  nationPolicies?: PilotNationPoliciesState;
  enemyFaction?: PilotEnemyFactionState;
  enemyManagers?: PilotEnemyManagersState;
  intelMerchant?: PilotIntelMerchantState;
  wpShopRefreshCount?: number;
  popFixV1Applied?: boolean;
  lastPopReportMonth?: number;
  lastSecurityRolloverMonth?: number;
  worldLevelState?: PilotWorldLevelState;
  rookieBoostState?: PilotRookieBoostState;
  nationForceCommit?: NationForceCommitOverride;
  autoRuns?: AutoMissionRun[];
  nationBuffs?: PilotNationBuffsState;
  revengeStreak?: number;
  capitalGuardians?: Record<string, PilotCapitalGuardianState>;
  fleets?: PilotFleetsState;
  fleetLog?: FleetLogEntry[];
  gearTransfers?: BaseGearTransfer[];
  /** BR-20: Fleet admirals (20 legendary VSS slots + recruit pool + Phản công loss stacks + Huấn luyện month tracker). */
  admirals?: PilotAdmiralsState;
  /** SEC-ALL: Optional appointed secretaries (extra role on seated VSS Commander fleet officers). */
  secretaries?: SecretaryAssignment[];
  /** BR-20: Last/next sector fought by the chỉ huy (used by Cận vệ / Kai Arden personality). */
  lastBattleSectorId?: string;
  /** AUTO-BUILD-1f: Monthly allied base government summary (last 12 months). */
  govReport?: GovMonthlyReportEntry[];
  /** P2-5: Optional resident transit queue and faction refugee reputation. */
  residents?: PilotResidentsState;
  /** AUTO-BUILD-1f: Monthly faction aid budgets and grant trackers (optional). */
  govAidState?: PilotGovAidState;
  /** CMDR-1a: Unpaid commander fleet upkeep covered by the national fund (optional). */
  commanderDebt?: number;
  /** CMDR-1b: Priority order of commander escort fleet IDs (first = first into battle, optional). */
  cmdrEscortOrder?: string[];
  /** CMDR-1c: Optional per-save commander escort share override by battle kind (0-100). */
  cmdrEscortShare?: Partial<CommanderEscortShareConfig>;
  /** CMDR-1c2: Optional per-save national fund share (%) for monthly commander fleet upkeep (0-100; undefined = config upkeepNationPct). */
  cmdrNationSharePct?: number;
  /** CMDR-1d2: Optional explicit commander GEAR lending orders (commander fleets only). */
  cmdrLoans?: CommanderGearLoan[];
  /** CMDR-1g: Optional commander task forces ("đội tác chiến") gathering GEAR across commander fleets. */
  taskForces?: TaskForce[];
  /** RAID-1-ENGINE: Infinity Mode currency (IF-Point) earned from raid stages & bonus wins. */
  ifPoints?: number;
  /** RAID-1-ENGINE: Infinity Mode "LAST HOPE" raid progression & active run state. */
  raids?: PilotRaidsState;
}

export type RaidId =
  | 'kemete'
  | 'tiamat'
  | 'apophis'
  | 'surtr'
  | 'kronos'
  | 'nihil';

export type RaidModeId = 'de' | 'trung_binh' | 'kho' | 'dia_nguc';

export type RaidStageNumber = 1 | 2 | 3;

export interface RaidGearSpec {
  rarity: ItemRarity;
  enchant: number;
}

export interface RaidKemeteModeConfig {
  minLevel: number;
  parties: number;
  stage1Drones: number;
  stage1Turrets: number;
  beltPct: number;
  stage2Drones: number;
  stage2Snipers: number;
  sentinels: number;
  bossHpShieldMult: number;
  bossAtkMult: number;
  bossActsPerRound: number;
  standardGear: RaidGearSpec;
  gearHpMult: number;
  gearAtkMult: number;
  drainDrones: number;
  drainPctEach: number;
  dropRare: number;
  dropEpic: number;
  dropLegendary: number;
}

export interface RaidsConfig {
  enabled: boolean;
  kemete: {
    modes: Record<RaidModeId, RaidKemeteModeConfig>;
  };
  beltEveryRounds: number;
  mobLevelOffset: number;
  sentinelLevelOffset: number;
  sentinelHpMult: number;
  maxTry: number;
  npcGearMinPct: number;
  npcGearMaxPct: number;
  npcGearFollowPct: number;
  npcGearPerLossPct: number;
  npcGearPer50RewardPct: number;
  simDataPctPerLoss: number;
  countdownRounds: number;
  unlockWinPct: number;
  unlockFailPct: number;
  maxMk: number;
  mkLevelStep: number;
  /** RAID-1-ENGINE-B: % of max-HP based burn / DoT a raid boss takes (100 = same as other units). */
  bossDotPct: number;
  /** RAID-1-ENGINE-B: 2 = boss numbers retuned; older saved configs are upgraded once. */
  tuneVersion: number;
}

export type RaidRewardStepKind = 'mult' | 'add';

export type RaidBoxGradeId = 'thuong' | 'hiem' | 'huyen_thoai' | 'than_thoai';

export interface RaidRewardRowConfig {
  base: number;
  step: number;
  stepKind: RaidRewardStepKind;
  override?: Partial<Record<RaidModeId, number | null>>;
}

export interface RaidBonusWinsConfig {
  mult: number;
  times: number;
  resetMonths: number;
}

export interface RaidRewardsConfig {
  currencyMult: RaidRewardRowConfig;
  ifPoints: RaidRewardRowConfig;
  boxModulePct: RaidRewardRowConfig;
  boxCardPct: RaidRewardRowConfig;
  boxMeritPct: RaidRewardRowConfig;
  boxSkillPct: RaidRewardRowConfig;
  boxGradeByMode: Record<RaidModeId, RaidBoxGradeId>;
  tierCurrency: RaidRewardRowConfig;
  tierIfPoints: RaidRewardRowConfig;
  tierBoxPct: RaidRewardRowConfig;
  mkBonusCurrencyPct: number;
  mkBonusIfPointsPct: number;
  mkBonusBoxPct: number;
  stageSplitPct: [number, number, number];
  bonusWins: RaidBonusWinsConfig;
}

export interface RaidActiveRunState {
  mk: number;
  mode: RaidModeId;
  stage: RaidStageNumber;
  tryNo: number;
  missionId: string;
  runSeed: number;
  stageIfPaid?: number;
}

export interface PilotRaidProgress {
  unlockedMk: number;
  barPct: number;
  simLosses: Record<string, number>;
  run?: RaidActiveRunState;
  bonusClears?: Record<string, number>;
  /** Number of runs already ENDED; fixes the ally roster of the next run. */
  runsStarted?: number;
  /** Stage 3 wins in any mode; 1 opens the next raid of the catalog. */
  clears?: number;
}

export type PilotRaidsState = Partial<Record<RaidId, PilotRaidProgress>>;

export interface BattleRaidTelegraph {
  source: 'belt' | 'sentinel' | 'kemete_laser';
  sourceUnitId?: string;
  row: CombatRow;
  rows?: CombatRow[];
  round: number;
  labelVi?: string;
  labelEn?: string;
}

export interface BattleRaidState {
  raidId: RaidId;
  mk: number;
  mode: RaidModeId;
  stage: RaidStageNumber;
  tryNo: number;
  maxTry: number;
  missionId: string;
  parties: number;
  simLosses: number;
  simDataPct: number;
  wave: 1 | 2;
  wave2Spawned?: boolean;
  telegraph?: BattleRaidTelegraph | null;
  sentinelTelegraphs?: Record<string, BattleRaidTelegraph>;
  kemetePhase?: 1 | 2 | 3;
  kemeteActionCount?: number;
  kemetePhaseSkillToggle?: number;
  kemeteFirewallRoundsLeft?: number;
  kemeteBrokenUntilRound?: number | null;
  kemeteSkipNextAction?: boolean;
  /** RAID-1-ENGINE-B: false right after a shield break until the shield climbs above 10%. */
  kemeteShieldBreakArmed?: boolean;
  /** RAID-1-ENGINE-B: last round in which Kemete ran its start-of-turn ticks. */
  kemeteLastTickRound?: number;
  kemeteCountdown?: number | null;
  kemeteLastLine?: string | null;
  lossReason?: 'raid_crash' | null;
}

export interface BattleRaidSummary {
  raidId: RaidId;
  mk: number;
  mode: RaidModeId;
  stage: RaidStageNumber;
  tryNo: number;
  maxTry: number;
  runEnded: boolean;
  missionFailed: boolean;
  lossReason?: 'raid_crash' | null;
  ifPointsGained: number;
  bonusWinApplied: boolean;
  bonusWinMult: number;
  boxesGranted: Array<{ id: string; qty: number }>;
  skillChestsGranted: { active: number; passive: number };
  barDeltaPct: number;
  barAfterPct: number;
  unlockedNewMk?: number | null;
  won: boolean;
  /** Tries left after this battle (next stage gets all tries back); 0 when the run ended. */
  triesLeft: number;
  /** IF-Points paid by this run so far, this battle included. */
  ifPointsRun: number;
  simDataPctBefore: number;
  simDataPctAfter: number;
  gearRangeBefore: [number, number];
  gearRangeAfter: [number, number];
  barBeforePct: number;
  /** Next raid of the catalog, only when this win opened it. */
  unlockedRaidId: RaidId | null;
}

export type TaskForceStatus = 'gathering' | 'active';

export type TaskForceMission = 'border' | 'trade';

export type TaskForceAssignedBy = 'commander' | 'auto';

export interface TaskForceRouteRef {
  a: string;
  b: string;
}

export interface TaskForceOriginRecord {
  sectorId: string;
  status: 'capital' | 'at_base' | 'escort';
  role: FleetRole;
}

export interface TaskForcePendingMember {
  /** Source commander fleet id queued until its current job finishes. */
  sourceFleetId: string;
  /** Ready GEAR requested for this member. */
  gear: number;
  /** True when the whole fleet should join; false when a detachment should be split. */
  wholeFleet: boolean;
  /** Optional preferred detachment leader id. */
  leaderId?: string | null;
}

export interface TaskForce {
  id: string;
  name: string;
  /** Optional single target base (may be empty string for mission task forces with no single target). */
  targetSectorId: string;
  role: FleetRole;
  days: number | null;
  leaderId: string | null;
  memberFleetIds: string[];
  engageEarly: boolean;
  createdDay: number;
  status: TaskForceStatus;
  /** Day the task force reached active status (for counting `days` once active). */
  activeDay?: number;
  /** Original stations of whole member fleets so recall/end restores them accurately. */
  originByFleetId?: Record<string, TaskForceOriginRecord>;
  /** Members queued via `whenBusy: 'after'` until their current job finishes. */
  pendingMembers?: TaskForcePendingMember[];
  /** CMDR-AUTO-2: Optional standing mission ('border' | 'trade'). */
  mission?: TaskForceMission;
  /** CMDR-AUTO-2: Optional assigned allied base IDs for 'border' mission. */
  assignedBases?: string[];
  /** CMDR-AUTO-2: Optional assigned trade routes for 'trade' mission. */
  assignedRoutes?: TaskForceRouteRef[];
  /** CMDR-AUTO-2: Who created/assigned this task force ('commander' | 'auto'). */
  assignedBy?: TaskForceAssignedBy;
  /** CMDR-AUTO-2: Lost listed bases/routes already logged so we don't spam daily. */
  lostListedLogged?: string[];
  /** CMDR-AUTO-2: Remembered return sector when a mission member rests at a safe base. */
  memberRestReturnByFleetId?: Record<string, string>;
}

export type CommanderLoanPurpose =
  | 'mission'
  | 'defend'
  | 'patrol'
  | 'pirate'
  | 'all';

export type CommanderBaseHelpMode = 'ask' | 'auto' | 'never';

export interface CommanderGearLoan {
  fleetId: string;
  sectorId: string;
  purpose: CommanderLoanPurpose;
  /** Max GEAR lent for this loan; null = as many as the base asks each time. */
  gearMax: number | null;
  /** Last worldDay this loan stays active (inclusive); null = standing until recalled. */
  untilDay: number | null;
  /** Optional mission / incident / raid reference for one-job loans. */
  missionRef?: string | null;
}

export type FleetFaction = 'ally' | 'enemy';
export type FleetKind = 'national' | 'commander';
export type FleetRole = 'defend' | 'assault' | 'patrol' | 'pirate' | 'reserve';
export type FleetStatus =
  | 'capital'
  | 'moving'
  | 'at_base'
  | 'in_battle'
  | 'escort'
  | 'joining';
export type FleetLogKind = 'order_cmd' | 'order_auto' | 'arrive' | 'battle';
export type TravelLegKind = 'flight' | 'gate' | 'subgate';
export type TravelOrderSource = 'commander' | 'auto';

export interface TravelConfig {
  switchOn: boolean;
  daysPerHop: number;
  transitBaseMinus: number;
  transitPerMkMinus: number;
  minDaysPerHop: number;
  gateTypeDays: number;
  subGateBaseFactor: number;
  subGatePerMkFactor: number;
  subGateCost: number;
}

export interface TravelLeg {
  from: string;
  to: string;
  kind: TravelLegKind;
  days: number;
}

export interface TravelRoute {
  legs: TravelLeg[];
  totalDays: number;
}

export interface BaseGearTransfer {
  id: string;
  faction: FleetFaction;
  fromSectorId: string;
  toSectorId: string;
  group: ForceCommitGroupId;
  count: number;
  locationId: string;
  route: TravelLeg[];
  currentLegIndex: number;
  legStartDay: number;
  moveStartDay: number;
  etaDay: number;
  orderedBy: TravelOrderSource;
}

export type FleetBattleType =
  | 'defend'
  | 'attack'
  | 'patrol'
  | 'pirate'
  | 'escort'
  | 'open_road'
  | 'other';

export interface FleetBattleRecord {
  day: number;
  fleetId: string;
  fleetName: string;
  taskForceId?: string;
  taskForceName?: string;
  baseId: string;
  battleType: FleetBattleType;
  won: boolean;
  cr: number;
  wp: number;
  exp: number;
}

export interface FleetLogEntry {
  day: number;
  faction: FleetFaction;
  fleetId: string;
  kind: FleetLogKind;
  params: Record<string, string | number | boolean>;
  textVi?: string;
  textEn?: string;
  /** FLEET-LOG-1: Optional structured battle outcome fields for Commander fleet fights. */
  battle?: FleetBattleRecord;
}

export interface FleetFlagshipConfig {
  id: string;
  nameVi: string;
  nameEn?: string;
  gearCap: number;
  hpPct: number;
  defPct: number;
  repairSpeedPct: number;
  extraDaysPerHop: number;
}

export type RegularForceKind = 'base' | 'national' | 'commander';

export interface FleetHireForceMultConfig {
  base: number;
  national: number;
  commander: number;
}

export interface FleetHireConfig {
  enabled: boolean;
  forceMult: FleetHireForceMultConfig;
  aiHireEnabled: boolean;
  aiKeepFundPct: number;
}

export interface CommanderFleetsEliteConfig {
  hpPct: number;
  atkPct: number;
  defPct: number;
}

export interface FleetSpeedMultConfig {
  base: number;
  national: number;
  commander: number;
}

export interface CommanderEscortShareConfig {
  defend: number;
  assault: number;
  patrol: number;
  pirate: number;
  mission: number;
}

export type CommanderEscortShareKey = keyof CommanderEscortShareConfig;

export type CommanderOrderKind =
  | 'top'
  | 'emergencyDefend'
  | 'openRoad'
  | 'escort'
  | 'defend'
  | 'assault'
  | 'helpMission'
  | 'patrol'
  | 'pirate'
  | 'wait';

export interface CommanderOrderPriorityConfig {
  top: number;
  emergencyDefend: number;
  openRoad: number;
  escort: number;
  defend: number;
  assault: number;
  helpMission: number;
  patrol: number;
  pirate: number;
  wait: number;
}

export interface CommanderOpenRoadConfig {
  on: boolean;
  everyDays: number;
  minReadyPct: number;
  minWinPct: number;
  help: boolean;
}

export interface CommanderFleetOrder {
  kind: CommanderOrderKind;
  priority: number;
  day: number;
}

export interface CommanderQueuedOrder {
  action: 'move' | 'recall' | 'joinEscort' | 'leaveEscort';
  kind: CommanderOrderKind;
  priority: number;
  day: number;
  targetId?: string;
  role?: FleetRole;
}

export type CommanderPendingOrder = CommanderQueuedOrder;
export type CommanderFinalGoal = CommanderQueuedOrder;

export interface CommanderFleetsConfig {
  switchOn: boolean;
  startFleets: number;
  startGearPerFleet: number;
  maxBase: number;
  maxPerMk: number;
  maxPer5Levels: number;
  poolBase: number;
  poolPerMk: number;
  defaultMaxGear: number;
  elite: CommanderFleetsEliteConfig;
  upkeepPerGearMonth: number;
  /** CMDR-1c2: Default share (%) of monthly keep cost the national fund pays (0-100, default 30). */
  upkeepNationPct: number;
  /** CMDR-1c2: Max CR per month the national fund may pay in total (share + in-place, default 500000). */
  nationMonthlyCapCr: number;
  /** CMDR-1c2: Days until a council upkeep-share proposal auto-approves (min 1, default 7). */
  councilProposalDays: number;
  /** CMDR-1c2: Factor (%) the council proposes relative to current nation share (0-100, default 50). */
  councilProposalFactorPct: number;
  /** CMDR-1b: Minimum commander fleets kept in escort group (default 5). */
  escortMin: number;
  /** CMDR-1b: Minimum days for a commander fleet to join escort (default 1). */
  joinDaysMin: number;
  /** CMDR-1b: Maximum days for a commander fleet to join escort (default 3). */
  joinDaysMax: number;
  /** CMDR-1c: Share (%) of non-own battle places reserved first for escort fleets by battle kind (0-100). */
  escortSharePct: CommanderEscortShareConfig;
  /** CMDR-1c: Share (%) of ready GEAR each base group keeps at home when escorts fight alongside (0-100). */
  baseKeepHomePct: number;
  /** CMDR-1d2: Default base commander help mode when baseState.cmdrHelp is unset (default 'ask'). */
  helpMode?: CommanderBaseHelpMode;
  /** CMDR-1d2: Days before a mission starts by itself when a cmdr_help inbox request expires (default 3). */
  helpDeadlineDays?: number;
  /** CMDR-1d2: Cooldown days before a base asks again after reject or expiry (default 30). */
  helpRetryDays?: number;
  /** CMDR-1e: Default priority (1..10, 1 = highest) per commander order kind. */
  orderPriority?: CommanderOrderPriorityConfig;
  /** CMDR-1e: Automatic open-road attack settings when a commander fleet is cut off. */
  openRoad?: CommanderOpenRoadConfig;
  /** CMDR-SELF-1: Automatic self-fight settings for idle commander fleets at allied bases. */
  selfFight?: CommanderSelfFightConfig;
}

export interface CommanderSelfFightConfig {
  enabled: boolean;
  minReadyPct: number;
}

export type FleetSelfFightMode = 'smart' | 'here' | 'base' | 'commander';

export interface FleetSelfFightConfig {
  off?: boolean;
  mode: FleetSelfFightMode;
  sectorId?: string;
}

export type FleetSmartReasonKey =
  | 'under_attack'
  | 'cmdr_help'
  | 'route_raid'
  | 'frontier_pressure'
  | 'route_reduced'
  | 'frontier_quiet'
  | 'rest_safe'
  | 'return_after_rest'
  | 'attack_adjacent'
  | 'hold_under_attack';

export interface FleetSmartAutoState {
  targetSectorId?: string;
  reasonKey?: FleetSmartReasonKey;
  reasonVi?: string;
  reasonEn?: string;
  priority?: number;
  resting?: boolean;
  returnSectorId?: string;
  updatedDay?: number;
}

export interface FleetSelfFightStats {
  month: number;
  cr: number;
  wp: number;
  exp: number;
  battles: number;
}

export interface FleetsConfig {
  switchOn: boolean;
  autoCommandOn: boolean;
  guardFleets: number;
  fleetLogSize: number;
  startFleets: number;
  startGearPerFleet: number;
  capitalPoolBase: number;
  capitalPoolPerMk: number;
  /** CAPITAL-1a: Allocation ceiling base for total faction fleets + reserve GEAR (checked only, never turned into GEAR). */
  capitalAllocBase?: number;
  /** CAPITAL-1a: Allocation ceiling added per capital MK (checked only, never turned into GEAR). */
  capitalAllocPerMk?: number;
  travelDaysPerHop: number;
  /** CMDR-1b: Travel flight speed multipliers by force kind (base x1, national x2, commander x4). */
  speedMult?: FleetSpeedMultConfig;
  flagshipChangeDays: number;
  namePoolVss: string[];
  namePoolEnemy: string[];
  flagships: FleetFlagshipConfig[];
  /** FLEET-HIRE-1: Regular GEAR hiring rules (shared force multipliers + AI monthly hiring). */
  hire?: FleetHireConfig;
  /** CMDR-1a: Commander personal guard fleets ("Hạm đội Cận vệ Commander", ally-only). */
  commander?: CommanderFleetsConfig;
  /** CMDR-1d: Posted fleet participation in automatic raids, frontier clashes, and base auto missions. */
  support?: FleetSupportConfig;
  /** CMDR-1f: Command rank seat ratios & battle buff percentages. */
  ranks?: FleetRanksConfig;
}

export type FleetRank = 'captain' | 'vice' | 'officer';

export interface FleetRanksConfig {
  /** Current GEAR per vice seat (min 1 seat when leader cap allows; default 50). */
  vicePer: number;
  /** Current GEAR per officer seat (default 12). */
  officerPer: number;
  /** Captain battle buff scaling % (default 100). */
  captainPct: number;
  /** Vice battle buff scaling % (default 90). */
  vicePct: number;
  /** Officer detachment-leader battle buff scaling % (default 80). */
  officerPct: number;
}

export interface FleetLeaderTransit {
  admiralId: string;
  arriveDay: number;
  fromSectorId?: string;
  toSectorId?: string;
}

export interface FleetCommandState {
  vices: (string | null)[];
  officers: (string | null)[];
  reserve: string[];
  /** Leaders currently transferring to this fleet ("đang điều chuyển", no buff until arriveDay). */
  transit?: FleetLeaderTransit[];
}

export interface FleetDetachedFrom {
  fleetId: string;
  returnDay: number | null;
  leaderRank: FleetRank;
  /** Original seat index on the source fleet (for restoring on return). */
  originSeat?: number;
  /** True once the detachment is traveling back to merge with its source fleet. */
  returning?: boolean;
}

export interface FleetSupportConfig {
  /** Auto-fight power per GEAR sent by national fleets (default 10). */
  powerPerGear: number;
  /** Auto-fight power per GEAR sent by commander fleets (default 12). */
  commanderPowerPerGear: number;
  /** % of sent fleet GEAR routed to repair/rest when side wins an auto raid/clash (0-100, default 10). */
  lossWinPct: number;
  /** % of sent fleet GEAR routed to repair/rest when side loses an auto raid/clash (0-100, default 30). */
  lossLosePct: number;
  /** Optional max GEAR lent per helper fleet to a base auto mission (null = no limit). */
  helpMaxGear: number | null;
}

export interface Fleet {
  id: string;
  name: string;
  faction: FleetFaction;
  /** CMDR-1a: Fleet ownership kind (absent = 'national'; 'commander' allowed only in pilot.fleets.ally). */
  kind?: FleetKind;
  /** CMDR-1a / CMDR-1f: Base GEAR cap override (flagship cap delta added on top). */
  maxGear?: number;
  /** CMDR-1d: Optional per-fleet max GEAR lent to base auto missions (null/undefined = inherit config/base). */
  helpMaxGear?: number | null;
  flagship: string;
  role: FleetRole;
  status: FleetStatus;
  locationId: string;
  targetId?: string;
  etaDay?: number;
  route?: TravelLeg[];
  currentLegIndex?: number;
  legStartDay?: number;
  moveStartDay?: number;
  orderedBy?: TravelOrderSource;
  recallHomeAfterLeg?: boolean;
  pool: BaseLifeGarrisonState;
  missionPct: ForceCommitRow;
  autoOrders: boolean;
  admiralId: string | null;
  flagshipChangeUntil?: number;
  pendingFlagship?: string;
  preBattleStatus?: 'capital' | 'at_base' | 'escort';
  /** BR-20: Cumulative GEAR level bonus granted by Huấn luyện admiral training (3/6 world months). */
  gearLevelBonus?: number;
  /** CMDR-1e: Active order metadata (commander fleets). */
  currentOrder?: CommanderFleetOrder;
  /** CMDR-1e: Single queued next order when current order outranks the new one (commander fleets). */
  pendingOrder?: CommanderPendingOrder;
  /** CMDR-1e: Blocking non-allied base id when currentOrder.kind === 'openRoad'. */
  blockedBy?: string;
  /** CMDR-1e: Original order to resume once the blocked road opens. */
  finalGoal?: CommanderFinalGoal;
  /** CMDR-1e: Per-fleet switch disabling automatic open-road attacks. */
  openRoadOff?: boolean;
  /** CMDR-1e: Last campaign day this fleet attempted/evaluated an open-road attack. */
  lastOpenRoadAttackDay?: number;
  /** CMDR-1f: Optional command staff (vices, officers, reserve, and in-transit transfers). */
  command?: FleetCommandState;
  /** CMDR-1f: Present when this fleet is a detachment ("Biệt đội") split from a parent fleet. */
  detachedFrom?: FleetDetachedFrom;
  /** CMDR-1g: Optional id of the commander task force this fleet currently belongs to. */
  taskForceId?: string;
  /** CMDR-SELF-1 / CMDR-AUTO-1: Per-fleet self-fight setting (missing = ON, mode 'smart'). */
  selfFight?: FleetSelfFightConfig;
  /** CMDR-AUTO-1: Optional smart-auto tracking state (target, reason, rest/return). */
  smartAuto?: FleetSmartAutoState;
  /** CMDR-SELF-1: Current world month self-fight earnings summary. */
  selfStats?: FleetSelfFightStats;
  /** CMDR-SELF-1: Last campaign day this fleet started a self-fight patrol. */
  lastSelfPatrolDay?: number;
  /** EVENT3-ALL: Extended stationing day granted by Tháng trị an. */
  stationedExtendUntil?: number;
  /** SEC-ALL: Optional travel-hour metadata when moving with an active secretary (other trips unchanged). */
  travelTotalHours?: number;
  travelSavedHours?: number;
  travelStartWorldDay?: number;
  etaWorldDay?: number;
}

export type SecretaryLevelId = 'L3' | 'L2' | 'L1';

export type SecretaryPosting = 'with_fleet' | 'with_commander' | 'at_hq';

export interface SecretaryLevelDef {
  id: SecretaryLevelId;
  nameVi: string;
  nameEn: string;
  speedPct: number;
  minSavedHours: number;
  statPct: number;
  buffEffectPct: number;
  max: number;
}

export interface SecretariesConfig {
  switchOn: boolean;
  levels: SecretaryLevelDef[];
}

export interface SecretaryAssignment {
  admiralId: string;
  levelId: SecretaryLevelId;
  posting: SecretaryPosting;
  appointedDay?: number;
}

export type AdmiralEffectScope = 'fleet' | 'side' | 'base' | 'nation' | 'commander';

export type AdmiralEffectWhen =
  | 'always'
  | 'round1'
  | 'fromRound:2'
  | 'fromRound:6'
  | 'rounds:1-50'
  | 'fromRound:51'
  | 'firstRounds:10'
  | 'vsPirates'
  | 'assaultEnemyBase'
  | 'ourBaseBesieged'
  | 'ourBaseBesieged:firstRounds:10'
  | 'enemyBaseBesiegedByFleet'
  | 'twoPlusFleets';

export interface AdmiralEffectStackRule {
  max: number;
  per: 'loss_at_base';
}

export interface AdmiralEffectDef {
  key: string;
  value: number;
  scope: AdmiralEffectScope;
  when: AdmiralEffectWhen;
  stack?: AdmiralEffectStackRule;
  noRecruitScale?: boolean;
}

export interface AdmiralPersonalityDef {
  prefer: FleetRole[];
  avoid?: 'retreat_early' | 'outnumbered';
  stayCapital?: boolean;
  followCommander?: boolean;
  joinOtherFleets?: boolean;
}

export interface AdmiralClassDef {
  classId: string;
  nameVi: string;
  nameEn: string;
  scopeTags: AdmiralEffectScope[];
  effects: AdmiralEffectDef[];
  personality: AdmiralPersonalityDef;
}

export interface LegendaryAdmiralDef {
  id: string;
  name: string;
  sex: 'M' | 'F';
  age: number;
  classId: string;
}

export interface AdmiralsConfig {
  switchOn: boolean;
  recruitBuffPct: number;
  recruitCost: number;
  trainingMonthsLegendary: number;
  trainingMonthsRecruit: number;
}

export interface PilotLegendaryAdmiralSlot {
  fleetId: string | null;
}

export interface PilotRecruitAdmiral {
  id: string;
  name: string;
  classId: string;
  faction: FleetFaction;
  fleetId: string | null;
}

export interface PilotAdmiralsState {
  legendary: Record<string, PilotLegendaryAdmiralSlot>;
  recruits: PilotRecruitAdmiral[];
  /** BR-20 Phản công: loss stack count per sectorId (`"<faction>:<sectorId>"` or `"<sectorId>"`). */
  counterAttackStacks?: Record<string, number>;
  /** BR-20 Huấn luyện: last world month a fleet received a +1 GEAR level training tick. */
  lastTrainingMonthByFleet?: Record<string, number>;
}

export interface ActiveBattleAdmiralEffect {
  classId: string;
  key: string;
  value: number;
  when: AdmiralEffectWhen;
  sourceAdmiralId: string;
  scope: 'fleet' | 'side';
  stacks?: number;
}

export interface BattleAdmiralContext {
  allyFleetIds: string[];
  enemyFleetIds: string[];
  creditBonusPct: number;
  siegeDamageBonusPct: number;
}

export interface PilotFleetsState {
  ally: Fleet[];
  enemy: Fleet[];
  reserve: {
    ally: number;
    enemy: number;
  };
  lastPoolCap?: {
    ally: number;
    enemy: number;
  };
  /** FLEET-HIRE-1: Last completed world month each faction ran AI regular GEAR hiring. */
  lastAiHireMonth?: {
    ally?: number;
    enemy?: number;
  };
  /** CMDR-1a: One-time flag marking starting commander fleets have been granted. */
  commanderInit?: boolean;
  /** CMDR-1a: Last world month commander fleet upkeep was settled (initialized to current month on first sight). */
  lastCmdrUpkeepMonth?: number;
  /** CMDR-1c2: Breakdown of the most recent settled monthly commander fleet upkeep. */
  lastCmdrUpkeep?: CommanderUpkeepRecord;
}

export interface CommanderUpkeepRecord {
  day: number;
  cost: number;
  nationPaid: number;
  walletPaid: number;
  nationInPlace: number;
  debtAdded: number;
  fundShort: boolean;
  capHit: boolean;
}

export type NationBuffId = 'guard' | 'support' | 'momentum' | 'revenge';

export interface NationGuardBuffConfig {
  triggerAvgPct: number;
  gainDefend: number;
  gainLost: number;
  rankMax: number;
  defFirstPct: number;
  defPerRankPct: number;
  alertRankMult: number;
  repairTimePct: number;
  repairExtraPer5Pct: number;
  repairMaxPct: number;
}

export interface NationSupportBuffConfig {
  rankMax: number;
  recruitPctPerRank: number;
  repairTimePctPerRank: number;
  frontFundPctPerRank: number;
  hauThuanGainPctPerRank: number;
}

export interface NationMomentumBuffConfig {
  rankMax: number;
  atkPctPerRank: number;
  idleMonths: number;
}

export interface NationRevengeBuffConfig {
  rankMax: number;
  cmdAtkPct: number;
  cmdHpPct: number;
  cmdExpPct: number;
  sideAtkPct: number;
  sideHpPct: number;
  sideExpPct: number;
}

export interface NationBuffsConfig {
  switchOn: boolean;
  floorPct: number;
  guard: NationGuardBuffConfig;
  support: NationSupportBuffConfig;
  momentum: NationMomentumBuffConfig;
  revenge: NationRevengeBuffConfig;
}

export type CapitalDefenseStepId = 'bao_dong_do' | 'vien_binh' | 'tu_thu';

export interface CapitalDefenseStepConfig {
  id: CapitalDefenseStepId;
  nameVi: string;
  belowAvgPct: number;
  effect?: 'capital_skills';
  extraGear?: number;
  levelPlus?: number;
  defPct?: number;
  guardian?: boolean;
}

export interface CapitalDefenseSkill19Config {
  chancePct: number;
  cooldownRounds: number;
  perTier: number;
  perLevel: number;
}

export interface CapitalDefenseSkill20Config {
  chancePct: number;
  chancePerTier: number;
  perTier: number;
  perLevel: number;
}

export interface CapitalDefenseEnhancedConfig {
  effectMult: number;
  cooldown19: number;
  chancePlus20: number;
  perHitCapPct: number;
}

export interface CapitalDefenseConfig {
  switchOn: boolean;
  kinds: BattleKind[];
  steps: CapitalDefenseStepConfig[];
  capitalTier: number;
  perHitCapPct: number;
  skill19: CapitalDefenseSkill19Config;
  skill20: CapitalDefenseSkill20Config;
  enhanced: CapitalDefenseEnhancedConfig;
}

export interface BattleCapitalDefenseState {
  active: boolean;
  sectorId: string;
  capitalName: string;
  holderSide: CombatSide;
  avgPct: number;
  capitalTier: number;
  capitalLevel: number;
  activeStepIds: CapitalDefenseStepId[];
  skillsEnabled: boolean;
  royalExtraGear: number;
  royalLevelPlus: number;
  royalSpawnedCount: number;
  defPct: number;
  guardianCall: boolean;
  /** Round number when skill #19 last fired (null = never fired yet). */
  lastSkill19Round: number | null;
  /** Highest round already processed by capitalDefense.onRoundStart. */
  lastProcessedRound: number;
}

export type BaseCombatSkillId =
  | '#1'
  | '#2'
  | '#3'
  | '#4'
  | '#5'
  | '#6'
  | '#7'
  | '#8'
  | '#9'
  | '#10'
  | '#11'
  | '#12'
  | '#13'
  | '#14'
  | '#15'
  | '#16'
  | '#17'
  | '#18';

export interface BaseCombatSkillNumericConfig {
  [key: string]: number | number[];
}

export interface BaseCombatSkillsConfig {
  switchOn: boolean;
  kinds: 'all' | BattleKind[];
  perHitCapPct: number;
  typeMult: Record<string, number>;
  skills: Record<BaseCombatSkillId, Record<string, number | number[]>>;
}

export interface ActiveBaseCombatSkillInstance {
  id: BaseCombatSkillId;
  buildingId: string;
  level: number;
  bac: number;
}

export interface BattleBaseCombatSkillPassiveMods {
  defPct: number;
  atkPct: number;
  critAddPct: number;
  dmgVsStealthFastPct: number;
  enemyEvaDeltaPct: number;
  enemyAccDeltaPct: number;
}

export interface BattleBaseCombatSkillsState {
  active: boolean;
  sectorId: string;
  baseName: string;
  holderSide: CombatSide;
  typeMult: number;
  skills: ActiveBaseCombatSkillInstance[];
  passiveMods: BattleBaseCombatSkillPassiveMods;
  lastProcessedRound: number;
  lastFiredRound: Partial<Record<BaseCombatSkillId, number>>;
  usesCount: Partial<Record<BaseCombatSkillId, number>>;
  usedOnce: Partial<Record<BaseCombatSkillId, boolean>>;
  activeDrones?: {
    remainingRounds: number;
    count: number;
    bac: number;
    level: number;
  } | null;
}

export interface CruiseMissileConfig {
  switchOn: boolean;
  rangeHops: number;
  dmgPctPerBac: number;
  cooldownDays: number;
  cooldownMinusDaysPer3Levels: number;
  nmPerBac: number;
  interceptPctPerBac: number;
  autoFire: boolean;
}

export type CapitalGuardianOverlordModeId = 'silver' | 'golden' | 'god';

export interface CapitalGuardianMultiConfig {
  maxTargets: number;
  minSharePct: number;
}

export interface CapitalGuardianFrenzyConfig {
  startRound: number;
  firstPct: number;
  everyRounds: number;
  perStackPct: number;
  maxStacks: number;
}

export interface CapitalGuardianOverlordStepConfig {
  id: CapitalGuardianOverlordModeId;
  nameVi: string;
  belowHpPct: number;
  atkPct: number;
  evaPct: number;
  defPct?: number;
  critPct?: number;
  critDmgPct?: number;
}

export interface CapitalGuardianModeText {
  vi: string;
  en: string;
}

export interface CapitalGuardianRewardBoxEntry {
  id: string;
  amount: number;
}

export interface CapitalGuardianRewardConfig {
  currency: {
    cr: number;
    wp: number;
    finalMultiple: number;
  };
  cards: {
    expCards: number;
    creditCards: number;
    wpCards: number;
    tier: 'highest' | number;
    finalMultiple: number;
  };
  skillRolls: {
    rolls: number;
    chancePct: number;
    finalMultiple: number;
  };
  boxes: {
    finalMultiple: number;
    list: CapitalGuardianRewardBoxEntry[];
  };
}

export interface CapitalGuardianConfig {
  switchOn: boolean;
  appearBelowPct: number;
  withdrawAtPct: number;
  levelBonusMin: number;
  levelBonusMax: number;
  levelBonusCapital: number;
  hpMult: number;
  shieldMult: number;
  atkMult: number;
  repairPctPerMonth: number;
  rebuildMonths: number;
  rebuildMaxCutPct: number;
  multi: CapitalGuardianMultiConfig;
  frenzy: CapitalGuardianFrenzyConfig;
  overlord: CapitalGuardianOverlordStepConfig[];
  modeTexts: Record<CapitalGuardianOverlordModeId, CapitalGuardianModeText>;
  reward: CapitalGuardianRewardConfig;
}

export interface PilotCapitalGuardianState {
  hp: number;
  shield: number;
  maxHp?: number;
  maxShield?: number;
  present: boolean;
  rebuildUntilMonth?: number;
}

export interface NationGuardBuffState {
  rank: number;
  battleThisMonth: boolean;
}

export interface NationSupportBuffState {
  rank: number;
}

export interface NationMomentumBuffState {
  rank: number;
  idle: number;
  capturedThisMonth?: boolean;
}

export interface FactionNationBuffsState {
  guard: NationGuardBuffState;
  support: NationSupportBuffState;
  momentum: NationMomentumBuffState;
}

export interface PilotNationBuffsState {
  ally: FactionNationBuffsState;
  enemy: FactionNationBuffsState;
}

export type NationBuffEffectPolarity = 'good' | 'bad' | 'neutral';

export interface NationBuffEffectItem {
  key: string;
  label: string;
  valueText: string;
  polarity: NationBuffEffectPolarity;
  direction?: 'up' | 'down' | 'flat';
}

export interface NationBuffViewRow {
  id: string;
  kind: 'buff' | 'policy';
  faction: 'allied' | 'hostile';
  name: string;
  rank: number;
  effectText: string;
  effects?: NationBuffEffectItem[];
  extraNote?: string;
}

export interface NationBuffsView {
  allyNationName: string;
  enemyNationName: string;
  allyRows: NationBuffViewRow[];
  enemyRows: NationBuffViewRow[];
  totalCount: number;
}

export interface RookieBoostPremiumStock {
  appearedDay: number;
  expiresDay: number;
  refreshesLeft: number;
}

export interface PilotRookieBoostState {
  thresholdGifted?: boolean;
  pendingUnlockPrompt?: { gearId: MechClassId };
  premiumStock?: RookieBoostPremiumStock;
}

export interface SystemToastBanner {
  id: string;
  textVi: string;
  textEn: string;
}

export interface PilotWorldLevelState {
  peakGearAvg: number;
  peakAllyCaptured: number;
  peakAllyHeldPct: number;
  peakEnemyCaptured: number;
  peakEnemyHeldPct: number;
  lastAnnounced?: number;
}

export type ManagerStatus = 'candidate' | 'reserve' | 'active' | 'transfer';

export interface ManagerStateEntry {
  status: ManagerStatus;
  sectorId?: string;
  arriveDay?: number;
  locked?: boolean;
  unpaidMonths?: number;
}

export interface PilotManagersState {
  byId: Record<string, ManagerStateEntry>;
  candidateIds: string[];
  candidatesMonth: number;
  auto?: boolean;
}

export type ManagerActionPayer = 'nation' | 'commander';

export type ManagerActionReason =
  | 'switch_off'
  | 'not_allied'
  | 'no_money'
  | 'seat_full_locked'
  | 'in_transfer'
  | 'invalid_manager'
  | 'already_hired'
  | 'not_hired';

export interface ManagerActionResult {
  ok: boolean;
  reason?: ManagerActionReason;
  cost?: number;
}

export type NationInboxCouncilPick = 'approve' | 'partial' | 'reject';

export type NationInboxChoice =
  | 'approve'
  | 'partial'
  | 'commander_wallet'
  | 'reject';

export type NationInboxStatus =
  | 'open'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'auto';

export type NationInboxResolvedBy = 'commander' | 'council' | 'system';

export interface NationInboxItem {
  id: string;
  kind: NationInboxKind;
  action: NationInboxActionKey;
  sectorId?: string;
  amount?: number;
  payload?: Record<string, unknown>;
  risk: NationRiskLevel;
  createdDay: number;
  deadlineDay: number;
  councilPick: NationInboxCouncilPick;
  councilAmount?: number;
  status: NationInboxStatus;
  resolvedBy?: NationInboxResolvedBy;
  resolvedDay?: number;
  resolvedChoice?: NationInboxChoice;
  resolvedPayer?: ManagerActionPayer;
}

export interface PilotNationInboxState {
  items: NationInboxItem[];
}

export interface PilotNationWithdrawState {
  month: number;
  amount: number;
  fundMonthStart?: number;
}

export interface PilotWpExchangeState {
  month: number;
  usedWp: number;
}

export type NationLedgerKind =
  | 'income'
  | 'subsidy_auto'
  | 'subsidy_inbox'
  | 'salary'
  | 'hire'
  | 'deposit'
  | 'withdraw'
  | 'battle_tax'
  | 'wp_exchange'
  | 'merchant'
  | 'aid_base'
  | 'central_budget'
  | 'admin_grant'
  | 'evacuation'
  | 'build_aid'
  | 'emergency_aid'
  | 'trade'
  | 'market_fee'
  | 'purchase_tax'
  | 'interest'
  | 'welfare'
  | 'gear_subsidy'
  | 'gear_market_vat'
  | 'gear_aid'
  | 'khuyen_mai'
  | 'nation_event';

export interface NationLedgerSalaryDetail {
  name: string;
  base?: string;
  sectorId?: string;
  amount: number;
}

export interface NationLedgerEntry {
  day: number;
  kind: NationLedgerKind;
  amount: number;
  currency?: 'wp';
  sectorId?: string;
  baseCr?: number;
  baseWp?: number;
  count?: number;
  monthIndex?: number;
  detail?: NationLedgerSalaryDetail[];
  personName?: string;
}

export type NationInboxActionReason =
  | 'not_found'
  | 'already_closed'
  | 'no_money'
  | 'not_allied'
  | 'invalid_choice'
  | 'no_ready_gear';

export interface NationInboxActionResult {
  ok: boolean;
  reason?: NationInboxActionReason;
  item?: NationInboxItem;
}

export type NationWithdrawReason =
  | 'switch_off'
  | 'invalid_amount'
  | 'limit_exceeded'
  | 'no_money';

export interface NationWithdrawResult {
  ok: boolean;
  reason?: NationWithdrawReason;
  amount?: number;
  remainingLimit?: number;
}

export type WpExchangeReason =
  | 'switch_off'
  | 'bad_amount'
  | 'no_wp'
  | 'cap_reached';

export interface WpExchangeStatus {
  cap: number;
  used: number;
  remaining: number;
  rate: number;
  nationWp: number;
}

export interface WpExchangeResult {
  ok: boolean;
  reason?: WpExchangeReason;
  wpSpent?: number;
  crGained?: number;
  remaining?: number;
}

export type TransferNationToBaseReason =
  | 'switch_off'
  | 'not_allied'
  | 'invalid_amount'
  | 'no_money'
  | 'over_cap';

export interface TransferNationToBaseResult {
  ok: boolean;
  reason?: TransferNationToBaseReason;
  pilot?: PilotAccount;
  sentCr: number;
  sentWp: number;
  maxCr: number;
  maxWp: number;
}

export type PolicyGroup = 'posture' | 'domestic';

export type FleetPosture = 'attack' | 'defend' | 'border' | 'reserve';

export interface PilotNationPolicySlots {
  posture: Array<string | null>;
  domestic: Array<string | null>;
  manualPosture: boolean[];
  manualDomestic: boolean[];
}

export interface PilotNationPoliciesState {
  slots: PilotNationPolicySlots;
  /** Legacy manual flags mirror kept optional for migration compatibility. */
  manual?: boolean[];
  lastProposalMonth?: number;
  /** Consecutive months with no posture trigger (for phat_trien_hoa_binh). */
  calmPostureMonths?: number;
  /** Last campaign month an allied base was lost (for phong_thu_chieu_sau). */
  lastLostBaseMonth?: number;
  /** Last campaign month an allied base was raided (for canh_gioi_bien_phong). */
  lastRaidedMonth?: number;
}

export interface CouncilPolicyPayload {
  group?: PolicyGroup;
  slot: number;
  from: string | null;
  to: string | null;
  votesFor: number;
  votesAgainst: number;
  votes: Array<Record<string, boolean>>;
}

export type PolicyActionReason =
  | 'switch_off'
  | 'invalid_slot'
  | 'invalid_policy'
  | 'wrong_group'
  | 'duplicate_policy'
  | 'conflict';

export interface PolicyActionResult {
  ok: boolean;
  reason?: PolicyActionReason;
  conflictWith?: string;
}

export type EnemyLeaderHistoryReason = 'reelected' | 'replaced' | 'max_terms';

export interface EnemyLeaderHistoryEntry {
  leaderId: string;
  fromMonth: number;
  toMonth: number;
  reason: EnemyLeaderHistoryReason;
}

export interface PilotEnemyPoliciesState {
  posture: Array<string | null>;
  domestic: Array<string | null>;
  calmPostureMonths?: number;
  lastLostBaseMonth?: number;
  lastRaidedMonth?: number;
}

export interface EnemyFundLedgerEntry {
  month: number;
  income: number;
  upkeep: number;
  spent: number;
  subsidy: number;
}

export interface PilotEnemyFactionState {
  name: string;
  leaderId: string | null;
  termStartMonth: number;
  termsServed: number;
  approval: number;
  approvalVss: number;
  startHostileCount: number;
  startAlliedCount: number;
  history: EnemyLeaderHistoryEntry[];
  leaderIntelUntil?: number;
  /** FOE-ECON-1: Enemy national treasury fund (CR, >= 0). */
  fund?: number;
  /** FOE-ECON-1: Last 20 monthly enemy economy ledger entries. */
  fundLedger?: EnemyFundLedgerEntry[];
  fundCr?: number;
  fundWp?: number;
  treasuryCr?: number;
  policies?: PilotEnemyPoliciesState;
}

export interface PilotEnemyManagersState {
  byId: Record<string, string | null>;
}

export type IntelMerchantItemKind = 'l2' | 'l3' | 'leader';

export interface IntelMerchantItem {
  id: string;
  kind: IntelMerchantItemKind;
  sectorId?: string;
  hops?: number;
  priceCr: number;
  priceWp: number;
  sold?: boolean;
}

export interface PilotIntelMerchantState {
  lastRollDay: number;
  arrivedDay?: number;
  leaveDay?: number;
  pauseUntilDay?: number;
  lastSummonDay?: number;
  inBattle?: boolean;
  items: IntelMerchantItem[];
}

export type IntelMerchantPayer = 'commander' | 'nation';

export type BuyIntelItemReason =
  | 'switch_off'
  | 'not_found'
  | 'sold'
  | 'gone'
  | 'no_cr'
  | 'no_wp';

export interface BuyIntelItemResult {
  ok: boolean;
  reason?: BuyIntelItemReason;
  pilot?: PilotAccount;
  item?: IntelMerchantItem;
}

export type SummonIntelMerchantReason =
  | 'switch_off'
  | 'disabled'
  | 'cooldown'
  | 'present';

export interface SummonIntelMerchantResult {
  ok: boolean;
  reason?: SummonIntelMerchantReason;
  pilot?: PilotAccount;
  daysLeft?: number;
}

export interface SummonIntelMerchantStatus {
  ready: boolean;
  daysLeft: number;
}

export type EnemyArchetype = 'drone' | 'gunship' | 'sniper' | 'repair_ship';

export type CombatSide = 'ally' | 'enemy';

export type CombatRow = 'front' | 'middle' | 'back';

export interface FormationRowModifier {
  /** Defense % modifier (e.g. 0.10 = +10% DEF, -0.10 = -10% DEF) */
  defensePct: number;
  /** General damage % modifier (e.g. 0 = 0%, -0.10 = -10% DMG) */
  damagePct: number;
  /** Additional damage % modifier for ranged weapons/units (e.g. 0.10 = +10% ranged DMG) */
  rangedDamagePct: number;
}

export interface FormationConfig {
  rowCapacities: Record<CombatRow, number>;
  rowMinimums?: Record<CombatRow, number>;
  maxUnitsPerSide: number;
  rowModifiers: Record<CombatRow, FormationRowModifier>;
}

export interface SquadFormationUnit {
  id: string;
  name: string;
  callsign: string;
  classId: MechClassId;
  isPlayer: boolean;
  row: CombatRow;
  formationCol: number;
}

export type UnitAnimState =
  | 'idle'
  | 'attacking'
  | 'hit'
  | 'shielded'
  | 'evaded'
  | 'casting'
  | 'destroyed';

export interface CombatUnit {
  id: string;
  name: string;
  callsign: string;
  side: CombatSide;
  row: CombatRow;
  formationCol?: number; // 0..(cols-1) within its row for adjacent splash & grid/radar layout
  hasLongRangeWeapon?: boolean;
  accuracyPct?: number;
  detectsStealth?: boolean;
  isPlayer: boolean;
  classId: MechClassId;
  archetype?: EnemyArchetype;
  isBoss?: boolean;
  bossId?: string;
  isStructure?: boolean; // Turrets / structures / orbital stations (square tokens in Radar View)
  level: number;
  skillLevel: number; // fallback for NPCs
  skillLevels: Record<string, number>;
  equippedSkillIds: string[]; // up to 6 active skills
  skillCooldowns: Record<string, number>; // skillId -> turns remaining
  usedOnceSkills: string[]; // Elite skills already consumed this battle
  stats: StatBlock;
  derived: DerivedStats;
  hp: number;
  shield: number;
  eventStealthEvaPct?: number;
  sp: number;
  isDefending: boolean;
  alive: boolean;
  statuses: ActiveStatusEffect[];
  hitsSinceOwnTurn?: number;
  revealedThisRound?: boolean;
  lastActionWasBuff?: boolean;
  eventDamagePct?: number;
  eventDamageVsPiratePct?: number;
  /** P2K: Base combat skill accuracy delta (can be negative, e.g. #11 Nhiễu sóng). */
  baseAccDeltaPct?: number;
  /** P2K: Base combat skill bonus damage % vs stealthed or fast targets (#9 Phòng không). */
  baseDmgVsStealthFastPct?: number;
  isPirate?: boolean;
  garrisonFrom?: string;
  forceGroup?: ForceCommitGroupId | 'royal' | 'fleet';
  /** BR-18a: id of the regular fleet that spawned this unit. */
  fleetId?: string;
  /** EVENT2-B/C: Fleet event leader metadata (pirate boss or mothership). */
  fleetEventId?: string;
  isMothership?: boolean;
  mothershipMk?: number;
  mothershipSkillIds?: string[];
  mothershipTurnCount?: number;
  mothershipHealUsed?: boolean;
  mothershipUltimateUsed?: boolean;
  /** EVENT2-C: True for mothership escorts so MK I/II/IX passives and retreat checks identify them. */
  isMothershipEscort?: boolean;
  /** EVENT2-B/C: Rear row pinned flag (unit stays in back row). */
  pinnedRearRow?: boolean;
  /** BR-11: true when this committed base unit is flying a spare GEAR from Bến GEAR dự phòng. */
  spare?: boolean;
  /** BR-16b: true for the Capital Guardian SHIP unit ("[Thủ hộ <tên quốc gia>]"). */
  isGuardian?: boolean;
  /** BR-16b: display class override (e.g. "Mẫu hạm"). */
  displayClassLabel?: string;
  /** BR-16b: number of attacks performed by this guardian during the current battle (for Đa mục tiêu). */
  guardianAttackCount?: number;
  /** BR-16b: active OVER LORD mode ('silver' | 'golden' | 'god' | null). */
  guardianOverlordMode?: CapitalGuardianOverlordModeId | null;
  /** BR-20: pre-resolved admiral battle effects active for this unit (own fleet + side + opponent blockade debuffs). */
  admiralEffects?: ActiveBattleAdmiralEffect[];
  /** BR-20: base maxShield before round-dependent shield cap shifts (e.g. Lá chắn năng lượng rounds 1-50 vs 51+). */
  baseMaxShieldBeforeRoundMod?: number;
  /** SEC-ALL: Officer id mapped to this specific GEAR unit in battle (if any). */
  officerAdmiralId?: string;
  /** SEC-ALL: Active secretary level on this officer's own GEAR. */
  secretaryLevelId?: SecretaryLevelId;
  /** SEC-ALL: Secretary stat multiplier (%) applied to all final combat stats of HER OWN GEAR only. */
  secretaryStatPct?: number;
  /** SEC-ALL: True when this GEAR is a 'with_commander' secretary fighting beside the chỉ huy. */
  secretaryWithCommander?: boolean;
  /** RAID-1-ENGINE: Party index 1..4 for raid allies. */
  raidParty?: number;
  /** RAID-1-ENGINE: Rolled NPC equipment factor % (e.g. 112 for "Đồ 112%"). */
  raidNpcGearPct?: number;
  /** RAID-1-ENGINE: Role marker for raid enemies & bosses. */
  raidRole?:
    | 'kemete'
    | 'sentinel'
    | 'turret'
    | 'sniper'
    | 'drone'
    | 'drain_drone'
    | 'guard_drone';
  /** RAID-1-ENGINE: Passive raid unit (never takes a turn, e.g. Drone Hút Năng Lượng). */
  raidPassive?: boolean;
  /** RAID-1-ENGINE: Actions per round for multi-action raid bosses (Kemete). */
  raidActsPerRound?: number;
  /** RAID-1-ENGINE-B: multiplier on damage-over-time based on max HP (0.1 = takes 10%). */
  raidDotMult?: number;
  /** RAID-1-ENGINE: Own action counter (Sentinel every 4th turn, Kemete turn script). */
  raidActionCounter?: number;
  /** RAID-1-ENGINE: Sentinel once-per-battle 50% HP shield refill flag. */
  raidSentinelShieldUsed?: boolean;
  /** RAID-1-ENGINE: Kemete MK II once-per-battle 15% HP self-repair flag. */
  raidKemeteSelfRepairUsed?: boolean;
  /** RAID-1-ENGINE: Kemete MK IV weapon-lock debuff locking one random active skill. */
  raidSkillLock?: { skillId: string; roundsLeft: number } | null;
  /** RAID-1-ENGINE: Kemete Phase 1 Firewall active (-30% damage by non-Siege). */
  raidFirewallActive?: boolean;
  /** RAID-1-ENGINE: Kemete Shield Break active (+50% damage taken until end of next round). */
  raidBrokenActive?: boolean;
  animState: UnitAnimState;
}

export const CLOAKED_SHIP_LOG_TOKEN = '__CLOAKED_SHIP__';

export type ActionType = 'attack' | 'skill' | 'defend';

export type PopupTone =
  | 'damage'
  | 'crit'
  | 'shield'
  | 'heal'
  | 'evade'
  | 'buff'
  | 'status';

export interface FloatingPopup {
  id: string;
  unitId: string;
  text: string;
  tone: PopupTone;
}

export type VoiceTrigger =
  | 'startTaunt'
  | 'skillAttack'
  | 'skillSupport'
  | 'supplyUse'
  | 'kill'
  | 'crit'
  | 'evade'
  | 'lowHp'
  | 'shieldBreak'
  | 'allyDown'
  | 'win'
  | 'lose';

export type VoiceSpeakerSide = 'ally' | 'player' | 'enemy';

export interface VoiceConfig {
  enabled: boolean;
  actionCooldown: number;
  maxPerRound: number;
  chances: Record<VoiceTrigger, number>;
}

export interface BattleVoiceState {
  enabled?: boolean;
  config?: VoiceConfig;
  enemyNation?: string;
  seed: number;
  counter: number;
  unitActionCounts: Record<string, number>;
  lastSpokeActionByUnit: Record<string, number>;
  spokenCountByRound: Record<number, number>;
  lowHpSpokenUnitIds: string[];
  winSpoken?: boolean;
  loseSpoken?: boolean;
}

export type CombatLogTag =
  | 'ATTACK'
  | 'SKILL'
  | 'DEFEND'
  | 'CRIT'
  | 'EVADE'
  | 'SHIELD'
  | 'HEAL'
  | 'STATUS'
  | 'KO'
  | 'SYSTEM'
  | 'VOICE';

export type CombatLogTemplateKey =
  | 'log.battleStart'
  | 'log.baseDefenseBonus'
  | 'log.baseBuffs'
  | 'log.tangVien'
  | 'log.defenderReinforcements'
  | 'log.chiVienArrived'
  | 'log.chiVienTrimmed'
  | 'log.enemyThreat'
  | 'log.activeEvent'
  | 'log.battleEventsApplied'
  | 'log.sectorSupply'
  | 'log.npcBuffCards'
  | 'log.voice'
  | 'log.enragePhaseActivated'
  | 'log.defend'
  | 'log.healSquad'
  | 'log.healSingle'
  | 'log.shieldSingle'
  | 'log.energize'
  | 'log.spTransfer'
  | 'log.evade'
  | 'log.damage'
  | 'log.destroyed'
  | 'log.statusApplied'
  | 'log.statusExpired'
  | 'log.shieldCrackNoShield'
  | 'log.shieldBreakBlocked'
  | 'log.burnTick'
  | 'log.regenTick'
  | 'log.registryDotTick'
  | 'log.registryHotTick'
  | 'log.controlResisted'
  | 'log.shieldRegen'
  | 'log.hpRegen'
  | 'log.statusCleansed'
  | 'log.splashDamage'
  | 'log.retreat'
  | 'log.buffApplied'
  | 'log.stanceToggle'
  | 'log.charging'
  | 'log.counterAttack'
  | 'log.scanReveal'
  | 'log.scanRevealNone'
  | 'log.invincibleBlock'
  | 'log.silencedBlocked'
  | 'log.stunnedSkip'
  | 'log.bossStunResistRestored'
  | 'log.wingmanChat'
  | 'log.unitMovesRow'
  | 'log.invalidTarget'
  | 'log.autoRepeatStopped'
  | 'log.useSupply'
  | 'log.supplyScanReveal'
  | 'log.supplyScanNone'
  | 'log.emergencyResupplyAlly'
  | 'log.emergencyResupplyEnemy'
  | 'log.prestageConfirm'
  | 'log.repairFreeDefeat'
  | 'log.repairFreeRetreat'
  | 'log.repairFee'
  | 'log.supplyDrop'
  | 'log.supplyDropLost'
  | 'log.baseSiegeDamaged'
  | 'log.baseSiegeHpDamaged'
  | 'log.baseSiegeCaptured'
  | 'log.capitalDefenseStart'
  | 'log.capitalSkillCast'
  | 'log.baseSkillsStart'
  | 'log.baseSkillCast'
  | 'log.guardianOverlordMode'
  | 'log.guardianRewardSkipped'
  | 'log.raidEvent';

export interface CombatLogEntry {
  id: string;
  round: number;
  actorName: string;
  actorSide?: CombatSide;
  actorIsPlayer?: boolean;
  actorIsBoss?: boolean;
  autoRuleNumber?: number; // >0 => [AUTO #N], 0 => [AUTO] fallback
  tag: CombatLogTag;
  category?: 'voice';
  templateKey: CombatLogTemplateKey;
  params: Record<string, string | number>;
}

export type CombatFxKind = 'laser' | 'missile' | 'railgun' | 'heal';
export type CombatFxTone = 'heal' | 'shield' | 'sp' | 'buff';

export interface CombatFxEvent {
  id: string;
  kind: CombatFxKind;
  tone?: CombatFxTone;
  fromSide: CombatSide;
  fromSlotIndex: number; // 0..7
  fromUnitId?: string;
  toSide: CombatSide;
  toSlotIndices: number[];
  toUnitIds?: string[];
  accentHex: string;
}

export interface BattleStarterSupportSummary {
  hpLost: number;
  lossPart: number;
  winPart: number;
  total: number;
  maxLevel: number;
}

export interface BattleSummary {
  outcome: 'victory' | 'defeat';
  retreated?: boolean;
  kind?: BattleKind;
  sourceId?: string | null;
  deployedGearId: MechClassId;
  sectorId: string;
  rounds: number;
  expGained: number;
  creditsGained: number;
  warPointsGained: number;
  baseCaptureBonusWp: number;
  supportExpPct?: number;
  supportCreditPct?: number;
  eventBonusLines?: BattleRewardBonusLine[];
  eventBonusTotals?: BattleRewardBonusTotals;
  starterSupport?: BattleStarterSupportSummary;
  repairFee?: number;
  repairFeeGross?: number;
  repairSubsidy?: number;
  repairFree?: boolean;
  retreatPenaltyExp?: number;
  retreatPenaltyCredit?: number;
  retreatPenaltyWp?: number;
  defeatPenaltyExp?: number;
  expBeforePenalty?: number;
  voucherCreditUsed?: Record<string, number>;
  voucherExpUsed?: Record<string, number>;
  voucherCreditRefund?: number;
  voucherExpRefund?: number;
  voucherRedeemed?: boolean;
  leveledUp: boolean;
  previousLevel: number;
  newLevel: number;
  statPointsGained: number;
  battlesToNextLevel: number;
  unlockedSectorId: string | null;
  enemiesDestroyed: number;
  totalEnemies: number;
  alliesSurviving: number;
  totalAllies?: number;
  allySize?: number;
  enemySize?: number;
  droppedItems: ItemInstance[];
  supplyDrop?: { templateId: string; qty: number; lostQty?: number };
  missionSupplyDrop?: { templateId: string; qty: number; lostQty?: number };
  siegeResult?: {
    sectorId: string;
    shieldBefore: number;
    shieldAfter: number;
    hpBefore: number;
    hpAfter: number;
    maxShield: number;
    maxHp: number;
    captured: boolean;
  };
  baseFund?: BattleFundSummary;
  guardianKill?: BattleGuardianKillSummary;
  raid?: BattleRaidSummary;
}

export interface BattleGuardianKillSummary {
  guardianName: string;
  cr: number;
  wp: number;
  expCardId: string | null;
  expCards: number;
  creditVoucherId: string | null;
  creditCards: number;
  skillRollsTotal: number;
  skillChestsActive: number;
  skillChestsPassive: number;
  skippedNames?: string[];
}

export interface BattleFundSummary {
  sectorId: string | null;
  cr: number;
  wp: number;
  nm?: number;
  taxCr: number;
  taxWp: number;
  capped: boolean;
}

export interface WingmanChatter {
  id: string;
  unitId: string;
  unitName: string;
  textKey: string;
}

export type BattleEventType =
  | 'turn_start'
  | 'attack'
  | 'skill_cast'
  | 'damage'
  | 'dodge'
  | 'heal'
  | 'shield_grant'
  | 'defend'
  | 'status_applied'
  | 'cleanse'
  | 'stunned'
  | 'kill';

export interface BattleEventFlags {
  crit?: boolean;
  dodge?: boolean;
  shieldAbsorbed?: boolean;
  kill?: boolean;
  splash?: boolean;
  counter?: boolean;
  isDebuff?: boolean;
  isBurn?: boolean;
  isRegen?: boolean;
  invincible?: boolean;
}

export interface BattleEvent {
  id: string;
  round: number;
  turn: number;
  actorId: string;
  targetId?: string;
  type: BattleEventType;
  amount?: number;
  shieldAbsorbed?: number;
  hpDamage?: number;
  spSpent?: number;
  skillId?: string;
  statusId?: StatusEffectType;
  dotSourceId?: string;
  flags?: BattleEventFlags;
}

export interface BattleRoundSnapshot {
  round: number;
  allyHp: number;
  allyMaxHp: number;
  allyHpPct: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyHpPct: number;
}

export interface SkillBreakdownStats {
  skillId: string; // 'basic_attack' or actual skillId
  uses: number;
  damage: number;
  healing: number;
  shieldGranted: number;
  crits: number;
}

export interface UnitBattleStats {
  unitId: string;
  name: string;
  classId: MechClassId;
  side: CombatSide;
  isPlayer: boolean;
  isBoss: boolean;
  alive: boolean;
  hp: number;
  maxHp: number;
  damageDealt: number;
  dotDamage: number;
  damageTakenHp: number;
  damageTakenShield: number;
  damageTakenTotal: number;
  healingDone: number;
  shieldGranted: number;
  shieldAbsorbed: number;
  hits: number;
  crits: number;
  critRate: number; // 0..100
  dodges: number;
  kills: number;
  deaths: number;
  turnsTaken: number;
  spSpent: number;
  buffsApplied: number;
  debuffsApplied: number;
  buffsReceived: number;
  debuffsReceived: number;
  damagePerTurn: number;
  skills: Record<string, SkillBreakdownStats>;
}

export interface TeamBattleStats {
  side: CombatSide;
  damageDealt: number;
  dotDamage: number;
  dotDamageUnattributed: number;
  damageTakenHp: number;
  damageTakenShield: number;
  damageTakenTotal: number;
  healingDone: number;
  shieldGranted: number;
  shieldAbsorbed: number;
  hits: number;
  crits: number;
  critRate: number;
  dodges: number;
  kills: number;
  deaths: number;
  turnsTaken: number;
  spSpent: number;
  buffsApplied: number;
  debuffsApplied: number;
  aliveCount: number;
  totalCount: number;
  remainingHp: number;
  totalMaxHp: number;
  remainingHpPct: number;
}

export interface RoundDamagePoint {
  round: number;
  allyCumulativeDamage: number;
  enemyCumulativeDamage: number;
}

export interface BattleMvpAward {
  unitId: string;
  value: number;
}

export interface BattleStatsSummary {
  rounds: number;
  ally: TeamBattleStats;
  enemy: TeamBattleStats;
  units: UnitBattleStats[];
  roundDamageSeries: RoundDamagePoint[];
  roundHpSeries: BattleRoundSnapshot[];
  mvps: {
    mostDamage: BattleMvpAward | null;
    mostHealing: BattleMvpAward | null;
    mostDamageTaken: BattleMvpAward | null;
    mostDodges: BattleMvpAward | null;
  };
}

export interface BattleChiVienEntry {
  id: string;
  n: number;
  arrived: boolean;
  side?: 'ally' | 'enemy';
  arriveRound?: number;
}

export interface PendingChiVienEntry {
  side: 'ally' | 'enemy';
  sourceId: string;
  count: number;
  level: number;
  tier: number;
  arriveRound: number;
}

export interface BattleChiVienBanner {
  side: 'ally' | 'enemy';
  sourceId: string;
  count: number;
  round: number;
}

export interface BattleForceCommitRow {
  sectorId: string;
  group: ForceCommitRowId;
  count: number;
  layer: ForceCommitLayerSource;
  /** BR-11: number of units in this row flying spare GEAR. */
  spareCount?: number;
  /** BR-18a: fleet metadata when group === 'fleet'. */
  fleetId?: string;
  fleetName?: string;
  /** CMDR-1c: True when this fleet row is a commander escort fleet. */
  escort?: boolean;
}

export interface BattleLifeInfo {
  band: BaseLifeSecurityBand;
  score: number;
  garrisonJoined: number;
  chiVien: BattleChiVienEntry[];
  forceRows?: {
    ally: BattleForceCommitRow[];
    enemy: BattleForceCommitRow[];
  };
}

export interface BattleState {
  sectorId: string;
  kind?: BattleKind;
  sourceId?: string | null;
  rewardMult?: number;
  /** EVENT2-A: Counter-attack op id when player joins a `phan_cong` assault. */
  counterAttackOpId?: string;
  /** EVENT2-A: Counter-attack assembled force joined up to battle ceiling. */
  counterAttackForceCount?: number;
  /** EVENT2-B/C: Active fleet event linked to this battle (pirate season or mothership). */
  fleetEventId?: string;
  /** EVENT2-B: True when launched via All-In ("Toàn lực xuất kích"). */
  isAllIn?: boolean;
  /** EVENT2-C: Remaining escort pool at battle start / during battle (for UI + MK IV summon + retreat). */
  fleetEventPoolRemaining?: number;
  /** EVENT2-C: True when a mothership retreated early after all battle escorts fell with pool > 0. */
  mothershipRetreated?: boolean;
  deployedGearId: MechClassId;
  squadSize: BattleSize;
  allySize?: number;
  enemySize?: number;
  sizeOverride?: number | null;
  units: CombatUnit[];
  turnOrder: string[];
  activeTurnIndex: number;
  round: number;
  turnCounter: number;
  selectedTargetId: string | null;
  selectedAllyTargetId: string | null;
  lastPlayerTargetId: string | null;
  autoStopNotice: AutoStopReason | null;
  wingmanChat?: WingmanChatter | null;
  log: CombatLogEntry[];
  events: BattleEvent[];
  roundSnapshots: BattleRoundSnapshot[];
  popups: FloatingPopup[];
  fxEvents: CombatFxEvent[];
  explodedUnitIds: string[];
  supplyByUnit?: Record<string, BattleSupplyUnitState>;
  npcSupply?: BattleNpcSupplyState;
  turnStep2Used?: number;
  turnLockedSkillIds?: string[];
  prestage?: PrestageState;
  voice?: BattleVoiceState;
  lifeInfo?: BattleLifeInfo;
  forceRef?: string;
  activeEventIds?: string[];
  startedAtMs?: number;
  startedAtWorldDay?: number;
  /** BR-16a: Capital defense thresholds & skill #19/#20 runtime state. */
  capitalDefense?: BattleCapitalDefenseState;
  /** P2K: Base combat skills runtime state for this battle. */
  baseCombatSkills?: BattleBaseCombatSkillsState;
  /** BR-16a -> BR-16b: Set true when capital starts below Tử thủ threshold (<30%). */
  capitalGuardianCall?: boolean;
  /** BR-16b: Set true while capital Thủ hộ is alive/present; triggers Enhanced skills #19/#20. */
  guardianPresent?: boolean;
  /** BR-20: Runtime summary of fleet admirals present in this battle. */
  admiralContext?: BattleAdmiralContext;
  /** STORY-1a: Active world operations affecting this battle (UI in STORY-1b). */
  worldOps?: BattleWorldOpTag[];
  /** CV-MID-a: Late-arriving chi viện waves scheduled for later rounds. */
  pendingChiVien?: PendingChiVienEntry[];
  /** CV-MID-a: Banner payload set when a mid-battle chi viện wave arrives (UI in CV-MID-b). */
  chiVienBanner?: BattleChiVienBanner | null;
  /** RAID-1-ENGINE: Active raid stage runtime state (telegraph, wave 2, Kemete phases & countdown). */
  raid?: BattleRaidState;
  isResolving: boolean;
  summary: BattleSummary | null;
}

export interface BattleNpcSupplyState {
  stockByUnit: Record<string, Record<string, number>>;
  sectorSupply: number;
  emergencyUsed: {
    ally: boolean;
    enemy: boolean;
  };
}

export type BattleSpeed = 1 | 2 | 3 | 5 | 10 | 12 | 15 | 20 | 30;

export interface AutoEquipClassWeights {
  attack: number;
  defense: number;
  fuel: number;
  spirit: number;
  shield: number;
  evasion: number;
  critBonusPct: number;
  armorPiercePct: number;
  splashPct: number;
  spRegenPerTurn: number;
  evasionMod: number;
  accuracyPct: number;
  longRangeBonus: number;
  detectStealthBonus: number;
  tierBonus: number;
  qualityWeight: number;
}

export interface AutoEquipConfig {
  replaceMarginPct: number;
  classWeights: Record<MechClassId, AutoEquipClassWeights>;
}

export interface AutoEquipTraitDeltas {
  critBonusPct: number;
  armorPiercePct: number;
  splashPct: number;
  spRegenPerTurn: number;
  evasionMod: number;
  accuracyPct: number;
  longRangeDelta: -1 | 0 | 1;
  detectStealthDelta: -1 | 0 | 1;
}

export interface AutoEquipSlotPlan {
  slot: PaperDollSlot;
  currentItem: ItemInstance | null;
  nextItem: ItemInstance | null;
  currentScore: number;
  nextScore: number;
  scoreDelta: number;
  changed: boolean;
  statDeltas: StatBlock;
  traitDeltas: AutoEquipTraitDeltas;
  reassignedFromGear: MechClassId | null;
}

export interface AutoEquipGearPlan {
  gearId: MechClassId;
  slots: AutoEquipSlotPlan[];
  changedCount: number;
  totalCurrentScore: number;
  totalNextScore: number;
  totalStatDeltas: StatBlock;
}

export interface AutoEquipPlan {
  mode: 'single' | 'all';
  targetGearId: MechClassId;
  gearPlans: AutoEquipGearPlan[];
  totalChangedSlots: number;
}

export interface AutoEquipUndoSnapshot {
  mode: 'single' | 'all';
  targetGearId: MechClassId;
  previousEquippedByGear: Partial<Record<MechClassId, EquippedSlotIds>>;
  changedSlotsCount: number;
  appliedAt: number;
}

export type StarterBoostScope = 'new_gears_only' | 'fill_empty_slots';

export interface StarterSlotConfig {
  templateId: string;
  level: number;
  quality: number;
}

export interface StarterSetConfig {
  enabled: boolean;
  slots: Omit<Record<PaperDollSlot, StarterSlotConfig>, 'radar'> & {
    radar?: StarterSlotConfig;
  };
  rookieBoostPct: number;
  boostScope: StarterBoostScope;
}

export type IconCatalogKind = 'normal' | 'buff' | 'debuff';

export type IconCatalogGroupId =
  | 'BS'
  | 'SS'
  | 'BF'
  | 'DB'
  | 'DT'
  | 'CC'
  | 'IMM'
  | 'EV'
  | 'RW'
  | 'MS';

export type IconCatalogTag = 'sys' | 'mods';

export interface IconCatalogLayer {
  symbol: string;
  color: string;
  opacity: number;
}

export interface IconCatalogRow {
  id: string;
  nameVi: string;
  group: IconCatalogGroupId;
  symbol?: string;
  layers?: IconCatalogLayer[];
  color: string;
  kind: IconCatalogKind;
  tag: IconCatalogTag;
  slashOverlay?: boolean;
}

export interface IconCatalogModRow {
  id: string;
  nameVi?: string;
  group?: IconCatalogGroupId;
  symbol?: string;
  layers?: IconCatalogLayer[];
  color?: string;
  kind?: IconCatalogKind;
  tag?: 'mods';
  slashOverlay?: boolean;
}

export type StatusBadgeLayout = 'A' | 'B';

export type StatusChipSizeSetting = 'small' | 'medium' | 'large';

export interface StatusDisplaySettings {
  badgeLayout: StatusBadgeLayout;
  phoneRows: number;
  desktopRows: number;
  playerPhoneRows: number;
  playerDesktopRows: number;
  statusChipSize?: StatusChipSizeSetting;
}

export type StatusDisplayDefaults = Partial<StatusDisplaySettings>;

export interface ShieldRegenConfig {
  enabled: boolean;
  basePct: number;
  perPointPct: number;
  capPct: number;
  notHitMult: number;
  hitPenaltyPct: number;
  minHitMultPct: number;
  restartTurns: number;
  hitModel?: 'multiplicative';
}

export type ItemLevelKind = 'equipment' | 'radar' | 'module';

export interface ItemKindLevelRule {
  init: number;
  step: number;
  enabled: boolean;
}

export interface ItemLevelsConfig {
  kinds: Record<ItemLevelKind, ItemKindLevelRule>;
  shopAboveLevel: number;
  shopTierAhead: number;
  dropWindow: number;
  dropDifficultyBonus: Record<SectorDifficulty, number>;
}

export interface SpEconomyConfig {
  regenPerSpirit: number;
  classFactor: Record<MechClassId, number>;
  costLevelPct: number;
  spCostMult: number;
}

export interface SupplyLimitMultConfig {
  assaultAttacker: number;
  assaultDefender: number;
  defendDefender: number;
  defendAttacker: number;
  bossEscort: number;
  bossPlayers: number;
}

export interface SupplyEconomyConfig {
  maxUsesPerBattle: number;
  spPriceMult: number;
  limitMult?: SupplyLimitMultConfig;
}

export interface SupplyStackConfig {
  cap: number;
}

export type EnemyLevelRangeKind =
  | 'patrol'
  | 'pirate'
  | 'assault'
  | 'defend'
  | 'boss';

export interface EnemyLevelRange {
  min: number;
  max: number;
  peak: number;
}

export interface EnemyLevelConfig {
  ranges: Record<EnemyLevelRangeKind, EnemyLevelRange>;
  peakChancePct: number;
  enemyLevelCapOverMax: number;
  capOverAnchor: number;
  mkOffsetByMk: number[];
  rangesV2Applied?: boolean;
}

export type ModuleDropEffectKey = StatKey | ModuleTraitKey;

export interface ModuleDropConfig {
  factor: number;
  shopCount: number;
  effectWeights: Record<ModuleDropEffectKey, number>;
}

export type EnragePhaseKey = 'rage' | 'frenzy' | 'berserker';

export interface EnragePhaseConfig {
  startRound: number;
  everyRounds: number;
  maxStacks: number;
  value: number;
}

export interface EnrageBerserkerConfig {
  startRound: number;
  everyRounds: number;
  maxStacks: number;
  critRatePct: number;
  critDamagePct: number;
  critOverflowRatio?: number;
}

export interface EnrageConfig {
  rage: EnragePhaseConfig;
  frenzy: EnragePhaseConfig;
  berserker: EnrageBerserkerConfig;
}

export interface SupplyBuffMultPctConfig {
  atk: number;
  def: number;
  crit: number;
}

export type FrameFxMode = 'float' | 'badges' | 'nudge' | 'flash' | 'off';

export interface FrameFxConfig {
  mediumMode: FrameFxMode;
  largeMode: FrameFxMode;
  maxTotal: number;
  fontScalePct?: number;
}

export interface BattleStatusStripConfig {
  enabled: boolean;
}

export interface StarterSupportConfig {
  enabled: boolean;
  lossHpRatio: number;
  winExpRatio: number;
  baseLevel: number;
  worldLevel: number;
  worldLevelPct: number;
  includeRetreat: boolean;
}

export type WorldLevelTerritoryMode = 'perBase' | 'perTenPct';

export type WorldLevelEnemyFloorKind =
  | 'assault'
  | 'defend'
  | 'patrol'
  | 'pirate'
  | 'mission'
  | 'event';

export interface WorldLevelTerritoryConfig {
  enabled: boolean;
  mode: WorldLevelTerritoryMode;
  perBaseLevels: number;
  perTenPctLevels: number;
  plusFinal: number;
}

export interface WorldLevelWeightsConfig {
  timePct: number;
  playerPct: number;
  territoryPct: number;
}

export interface WorldLevelEnemyFloorConfig {
  enabled: boolean;
  pct: number;
  gapMax: number;
  kinds: WorldLevelEnemyFloorKind[];
}

export interface WorldLevelConfig {
  enabled: boolean;
  startAfterYears: number;
  timeBase: number;
  perYear: number;
  gearTopN: number;
  plusGear: number;
  territory: WorldLevelTerritoryConfig;
  weights: WorldLevelWeightsConfig;
  neverDecrease: boolean;
  useForStarterSupport: boolean;
  enemyFloor: WorldLevelEnemyFloorConfig;
}

export interface RookieBoostShopConfig {
  enabled: boolean;
  chancePct: number;
  priceWp: number;
  priceCr: number;
  stayMonths: number;
  maxRefreshes: number;
}

export interface RookieBoostConfig {
  enabled: boolean;
  pct: number;
  giftAtWorldLevel: number;
  giftPerLowGear: number;
  unlockGiftMinWorldLevel: number;
  unlockGiftCount: number;
  shop: RookieBoostShopConfig;
}

export interface WpShopRefreshConfig {
  maxRefresh: number;
  freeRefresh: number;
  basePrice: number;
  stepPrice: number;
}

export interface AdminConfig {
  godMode: boolean;
  oneHitKills: boolean;
  alwaysWin: boolean;
  rewardMultiplier: number;
  rewardSoftCapUnits?: number;
  battleRewards?: BattleRewardsConfig;
  battlePenalty?: BattlePenaltyConfig;
  maxUnitsPerSide?: number;
  battleSizeOverride: BattleSize | null;
  sectorSizeRanges?: Record<string, SectorSizeRange>;
  softEnrageEnabled: boolean;
  enrage?: EnrageConfig;
  forceBoss: boolean;
  battleLevelOffsetOverride: number | null;
  maxLevel?: number;
  shopMinStock: number;
  shopMaxStock: number;
  shopRarityWeights: Record<ItemRarity, number>;
  shopPriceMultiplier: number;
  wpRefresh?: WpShopRefreshConfig;
  formation: FormationConfig;
  autoEquip?: AutoEquipConfig;
  starterSet?: StarterSetConfig;
  iconCatalogMods?: IconCatalogModRow[];
  statusDisplayDefaults?: StatusDisplayDefaults;
  cardPopupStaggerMs?: number;
  cardPopupFlightMs?: number;
  cardPopupMaxConcurrent?: number;
  cardPopupZoneWidthPct?: number;
  cardPopupZoneHeightPct?: number;
  cardPopupStartScalePct?: number;
  cardPopupEndScalePct?: number;
  cardPopupLanesEnabled?: boolean;
  cardPopupFlightDir?: 'out' | 'in';
  cardPopupLaneMap?: Partial<
    Record<
      'hpLoss' | 'hpGain' | 'shieldLoss' | 'shieldGain' | 'buff' | 'debuff',
      'z1' | 'z2' | 'z3' | 'z4' | 'z5L' | 'z5R' | 'z6L' | 'z6R' | 'random'
    >
  >;
  cardPopupFontMinPx?: number;
  cardPopupFontNormalPx?: number;
  cardPopupFontMaxPx?: number;
  radarPopupStartScalePct?: number;
  radarPopupSmallScalePct?: number;
  radarPopupLargeScalePct?: number;
  radarPopupBigMaxUnits?: number;
  shieldRegen?: ShieldRegenConfig;
  spEconomy?: SpEconomyConfig;
  fluxTransfer?: FluxTransferConfig;
  supplyEconomy?: SupplyEconomyConfig;
  supplyStack?: SupplyStackConfig;
  enemyLevel?: EnemyLevelConfig;
  shieldCrackedMult?: number;
  shieldCrackedTurns?: number;
  shieldDamageOverrides?: Record<string, number>;
  boxCapacity?: number;
  warehouseCapacity: number;
  ignoreFrontline?: boolean;
  noticeDurationSec?: number;
  ui?: {
    bannerOpacityPct?: number;
    showAdditionalInfo?: boolean;
  };
  bannerDefaultsV1?: boolean;
  logExpandedRecentRounds?: number;
  cardFramesPerRowDesktop?: number;
  cardFramesPerRowPhone?: number;
  frameFx?: FrameFxConfig;
  battleStatusStrip?: BattleStatusStripConfig;
  baseTypes?: BaseTypesConfig;
  baseBuffs?: BaseBuffsConfig;
  baseCapture?: BaseCaptureConfig;
  forceCommit?: ForceCommitConfig;
  gearRecovery?: GearRecoveryConfig;
  autoMissions?: AutoMissionsConfig;
  nationBuffs?: NationBuffsConfig;
  capitalDefense?: CapitalDefenseConfig;
  capitalGuardian?: CapitalGuardianConfig;
  baseCombatSkills?: BaseCombatSkillsConfig;
  cruiseMissile?: CruiseMissileConfig;
  fleets?: FleetsConfig;
  travel?: TravelConfig;
  admirals?: AdmiralsConfig;
  secretaries?: SecretariesConfig;
  storyteller?: StorytellerConfig;
  baseReinforce?: BaseReinforceConfig;
  civilForce?: CivilForceConfig;
  supplyConvoys?: SupplyConvoysConfig;
  fleetEvents?: FleetEventsConfig;
  gearMarket?: GearMarketConfig;
  supplyLoadoutSlots?: number;
  supplyUsesPerTurn?: number;
  supplyBuffMultPct?: SupplyBuffMultPctConfig;
  supplyScanCount?: number;
  supplyShopMinTypes?: number;
  supplyShopMaxTypes?: number;
  supplyShopMinQty?: number;
  supplyShopMaxQty?: number;
  supplyShopMaxRefreshes?: number;
  supplyShopRefreshBaseCost?: number;
  supplyWpPriceDivisor?: number;
  supplyWpMinTier?: number;
  supplyWpDupWeight?: number;
  supplyWpMaxCopies?: number;
  extenderLevelsPerSocket?: number;
  maxSkillModulesPerGear?: number;
  itemLevels?: ItemLevelsConfig;
  moduleDrop?: ModuleDropConfig;
  pirates?: PiratesConfig;
  turnPhase?: TurnPhaseConfig;
  prestage?: PrestageConfig;
  stealth?: StealthConfig;
  npcSupply?: Partial<NpcSupplyConfig>;
  supplyMaxPerTypePerBattle?: number;
  skillMaxLevel?: number;
  mapPack?: MapPackDefinition | null;
  passiveScaleAfter5?: number;
  restorePctCap?: number;
  passiveSlots?: PassiveSlotsConfig;
  activeSlots?: ActiveSlotsConfig;
  skillTiers?: SkillTiersConfig;
  skillWpCostFactor?: number;
  skillCardPriceMult?: number;
  cardShop?: CardShopConfig;
  priceOverrides?: Record<string, number>;
  skillMods?: SkillModDefinition[];
  vouchers?: VoucherConfig;
  valueCardShop?: ValueCardShopConfig;
  starterEvent?: StarterEventConfig;
  starterSupport?: StarterSupportConfig;
  worldLevel?: WorldLevelConfig;
  rookieBoost?: RookieBoostConfig;
  supplyRewards?: SupplyRewardsConfig;
  crateShop?: CrateShopConfig;
  baseSiege?: BaseSiegeConfig;
  buffCards?: BuffCardsConfig;
  npcBuffCards?: Partial<NpcBuffCardsConfig>;
  voice?: Partial<VoiceConfig>;
  cardTiers?: CardTiersConfig;
  mysteryBoxes?: MysteryBoxesConfig;
  medals?: MedalsConfig;
  monthlyEconomy?: MonthlyEconomyConfig;
  showMonthReport?: boolean;
  events?: GameEvent[];
  eventCaps?: Partial<Record<EventModifierTarget, EventCapRule>>;
  eventTimezone?: string;
  eventScales?: EventScaleDef[];
  eventSystem?: EventSystemConfig;
  events3V1?: boolean;
  worldFx?: WorldFxConfig;
  reinforcements?: ReinforcementsConfig;
  stun?: StunConfig;
  worldTime?: WorldTimeConfig;
  threat?: ThreatConfig;
  baseLife?: BaseLifeConfig;
  nation?: NationConfig;
  raids?: RaidsConfig;
  raidRewards?: RaidRewardsConfig;
  switchesOnV1?: boolean;
  skillMaxV30?: boolean;
  intelBagMigrated?: boolean;
  eventsMonthV1?: boolean;
  merchantEventsV1?: boolean;
  galacticFederationEventV1?: boolean;
  wpWeekMonthsV1?: boolean;
  voiceV2Applied?: boolean;
  supplyPassiveV2Applied?: boolean;
  policiesV2Applied?: boolean;
  showRawI18nKeys: boolean;
}

export interface StunBossResistRule {
  maxStacks: number;
  cooldownTurns: number;
}

export interface StunBossResistConfig {
  default: StunBossResistRule;
  byBossId: Record<string, StunBossResistRule>;
}

export interface StunConfig {
  enabled: boolean;
  immunityTurnsAfter: number;
  bossResist: StunBossResistConfig;
}

export interface ThreatAlertTier {
  minBases: number;
  shipPct: number;
  gearPlus: number;
}

export interface ThreatAlertConfig {
  enabled: boolean;
  tiers: ThreatAlertTier[];
  maxShipPct: number;
  maxGearPlus: number;
  minPlusOneShip: boolean;
  rewardSharePct: number;
  kinds: Record<BattleKind, boolean>;
}

export interface ThreatConfig {
  enemyCountEnabled: boolean;
  enemyGearEnabled: boolean;
  alert: ThreatAlertConfig;
  templateAdded: boolean;
  reinforceOffApplied?: boolean;
}

export interface BaseLifeSwitchesConfig {
  life: boolean;
  security: boolean;
  clashes: boolean;
  garrison: boolean;
  chiVien: boolean;
  economy: boolean;
  buildings: boolean;
  missions: boolean;
  traits: boolean;
}

export interface BaseLifeTierConfig {
  nameVi: string;
  nameEn: string;
  slots: number;
  garrisonStart: number;
  garrisonCap: number;
  popCap: number;
  incomeMultPct: number;
  siegeHpMultPct: number;
}

export type BaseLifePopSituationKey =
  | 'very_safe'
  | 'normal'
  | 'danger'
  | 'under_attack'
  | 'low_supply';

export interface BaseLifePopSituationRow {
  key: BaseLifePopSituationKey;
  labelVi: string;
  labelEn?: string;
  birthMult: number;
  deathMult: number;
}

export interface BaseLifePopulationConfig {
  birthPctPerMonth: number;
  deathPctPerMonth: number;
  migrationPctPerMonth: number;
  birthPctPerDay?: number;
  deathPctPerDay?: number;
  migrationPctPerDay?: number;
  raidLossPct: number;
  crewPerGear: number;
  startPopPct: number;
  baseRatiosPopulationMultiple?: number;
  migrationScalesWithPop?: boolean;
  lowSupplyBelow?: number;
  situation?: BaseLifePopSituationRow[];
}

export type BaseLifeSecurityBandKey =
  | 'rat_an_toan'
  | 'an_toan'
  | 'trung_binh'
  | 'nguy_hiem'
  | 'nguy_hiem_cao'
  | 'binh_thuong'
  | 'nguy_co_thap'
  | 'nguy_co_cao'
  | 'cang_thang_cao'
  | 'bi_de_doa';

export interface BaseLifeSecurityBand {
  key: BaseLifeSecurityBandKey;
  labelVi: string;
  labelEn: string;
  min: number;
  colorHex: string;
  allyShips: number;
  enemyShipPct: number;
  enemyGear: number;
}

export interface BaseLifeSecurityJumpsConfig {
  lostBattle: number;
  unansweredRaid: number;
  wonDefend: number;
  patrolWin: number;
  supplyDelivered: number;
  skirmishWon: number;
  skirmishLost: number;
}

export interface BaseLifeSecurityV2Config {
  baseline1Hop: number;
  baseline2Hop: number;
  baseline3PlusHop: number;
  perStationedGear: number;
  perPatrolSortie: number;
  perPirateSortie: number;
  perWin: number;
  perRaided: number;
  perLost: number;
  perAdjacentEnemy: number;
  perPirateUnanswered: number;
  carryPct: number;
}

export interface BaseLifeSecurityConfig {
  v2Enabled?: boolean;
  bandsV2Applied?: boolean;
  v2?: BaseLifeSecurityV2Config;
  bands: BaseLifeSecurityBand[];
  enemyCapitalLabelVi: string;
  enemyCapitalLabelEn?: string;
  ourCapitalScore: number;
  perHostileNeighbour: number;
  strongNeighbourMult: number;
  calmPerGarrisonGear: number;
  supplyGoodAt: number;
  supplyGoodCalm: number;
  supplyBadBelow: number;
  supplyBadStress: number;
  jumps: BaseLifeSecurityJumpsConfig;
}

export interface BaseLifeClashesConfig {
  minBandKey: BaseLifeSecurityBandKey;
  clashChanceAtMaxPct: number;
  raidBandKey: BaseLifeSecurityBandKey;
  raidRatioPct: number;
  raidMin: number;
  raidMax: number;
  musterDays: number;
  skirmishesPerUpdate: number;
  skirmishSiegeShieldDmg: number;
  skirmishSiegeHpDmg: number;
}

export interface BaseLifeGarrisonConfig {
  upkeepPerGearMonth: number;
  recruitCost: number;
  autoRefill: boolean;
  refillEveryDays: number;
  repairFee: number;
  repairDays: number;
  joinDefendMax: number;
  supportPerBarracksLevel: number;
  supportHireCost: number;
  supportUpkeepMonth: number;
  /** FOE-ECON-1: days per hop for recruited garrison GEAR marching from own capital (default 3; 0 = instant). */
  marchDaysPerHop?: number;
}

export interface BaseLifeChiVienConfig {
  sendPct: number;
  keepPct: number;
  keepMinPct: number;
  keepMaxPct: number;
  baseChancePct: number;
  perExtraHopPct: number;
  perDangerBandPct: number;
  relayBonusPct: number;
  capitalHops: number;
  lateChancePct: number;
  lateMinRound: number;
  lateMaxRound: number;
  enemyChiVien: boolean;
}

export interface BaseLifeSupplyConfig {
  start: number;
  decayPerDay: number;
  decayUnderAttackPerDay: number;
  buyCostPer10: number;
  deliveredAmount: number;
  passiveLevel?: number;
  passiveRefillPerDay?: number;
}

export interface BaseLifeEconomyConfig {
  splitBasePct: number;
  splitNationPct: number;
  splitCommanderPct: number;
  subsidyCapPerMonth: number;
}

export interface BaseLifeBuildingEffects {
  popCapPct?: number;
  repairFeePct?: number;
  repairDays?: number;
  repairDaysMinus?: number;
  supplyDecayPct?: number;
  tierUp?: number;
  supportBarracks?: number;
  supportSlots?: number;
  spareGearSlots?: number;
  incomePct?: number;
  popGrowthPct?: number;
  attractionPct?: number;
  garrisonCapPlus?: number;
  chiVienPct?: number;
  tensionRatePct?: number;
  defPct?: number;
  enemyShipPct?: number;
  shieldPctBoth?: number;
  siegeShieldRegenPct?: number;
  subGate?: number;
  supplyCapPlus?: number;
  siegeShieldMaxPct?: number;
  siegeHpPlus?: number;
  managerSeatsPlus?: number;
  buildQueuePlus?: number;
  marketTaxPct?: number;
  nmStorageCapPlus?: number;
}

export interface BaseTypePassiveEffects
  extends Partial<BaseLifeBuildingEffects> {
  buildCostPct?: number;
  siegeDamageTakenPct?: number;
  nmOutputPct?: number;
  refugeeIntakePct?: number;
  transportSpeedPct?: number;
}

export interface BaseTypeRow {
  id: BaseType;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn?: string;
  tokenShape: BaseTokenShape;
  battleSize: BattleSize;
  hpL1: number;
  shieldL1: number;
  hpPerLevel: number;
  shieldPerLevel: number;
  hpPerMk: number;
  shieldPerMk: number;
  defenseSquad: number;
  localPerMk: number;
  patrolTypeMult: number;
  /** BR-11: multiplier for Bến GEAR dự phòng spareGearSlots at this base type (default 1; 2 for shipyard/logistics/transit/trade; 10 for capital). */
  spareSlotMult?: number;
  genWeightNear: number;
  genWeightMid: number;
  templateFrom: BaseType;
  passiveVi: string;
  passiveEffects: BaseTypePassiveEffects;
}

export interface CustomBaseTypeRow extends Omit<BaseTypeRow, 'id'> {
  id: string;
  roleOf: BaseType;
}

export interface BaseTypesConfig {
  capitalMult: number;
  rows: Record<BaseType, BaseTypeRow>;
  customRows?: CustomBaseTypeRow[];
}

export type BuildingCategory =
  | 'core'
  | 'economy'
  | 'welfare'
  | 'military'
  | 'logistics'
  | 'capital'
  | 'sub';

export type BuildingJobGroup =
  | 'mining'
  | 'industry'
  | 'trade'
  | 'service'
  | 'leisure'
  | 'research'
  | 'military';

export interface BuildingEffectFormula {
  key: string;
  atL1: number;
  perLevel: number;
  perBac: number;
  cap?: number;
}

export interface BaseLifeBuildingDef {
  id: string;
  nameVi: string;
  nameEn: string;
  category?: BuildingCategory;
  jobGroup?: BuildingJobGroup;
  namesByBac?: string[];
  namesByBacEn?: string[];
  maxLevel: number;
  minTier: number;
  capitalOnly: boolean;
  notForCapital?: boolean;
  uniqueFaction?: 'allied' | 'hostile';
  deployOnly?: boolean;
  skillIds?: string[];
  descriptionVi?: string;
  descriptionEn?: string;
  costL1?: number;
  costGrowthPct?: number;
  nmPerBac?: number;
  wpPerBac?: number;
  jobsPctPerLevel?: number;
  minStaffPct?: number;
  costByLevel: number[];
  staffPerLevel?: number;
  effectsByLevel: BaseLifeBuildingEffects[];
  effects?: BuildingEffectFormula[];
}

export type BaseLifePrebuiltByTier = Record<string, string[]>;

export interface BaseLifeBuildingsCrewsConfig {
  byType: Partial<Record<BaseType, number>>;
  defaultCrews: number;
  crewsPerMk: { default: number } & Partial<Record<BaseType, number>>;
}

export interface BaseLifeBuildingTypeRule {
  buildTimePct: number;
}

export interface BaseLifeBuildingsRulesConfig {
  bacTimeMult: number[];
  byType: Partial<Record<BaseType, BaseLifeBuildingTypeRule>>;
}

export interface BaseLifeBuildingsConfig {
  baseBuildDays: number;
  discountFirstN: number;
  discountPct: number;
  staffPerLevel: number;
  catalog: BaseLifeBuildingDef[];
  prebuiltByTier: BaseLifePrebuiltByTier;
  crews: BaseLifeBuildingsCrewsConfig;
  buildingRules?: BaseLifeBuildingsRulesConfig;
  autoBuildSkipInactive?: boolean;
  buildingsV2Applied?: boolean;
  buildingsCatalogV2Applied?: boolean;
}

export interface BaseLifeTraitEffects {
  defPct?: number;
  enemyShipPct?: number;
  pirateMult?: number;
  hiddenFromIntel?: boolean;
  incomePct?: number;
  supplyDecayPct?: number;
  popGrowthPct?: number;
  attractionPct?: number;
  repairSpeedPct?: number;
  chiVienPct?: number;
  tensionRatePct?: number;
  shieldPctBoth?: number;
  siegeShieldRegenPct?: number;
  garrisonCapPlus?: number;
  nmOutputPct?: number;
}

export interface BaseLifeTraitDef {
  id: string;
  nameVi: string;
  nameEn: string;
  positive: boolean;
  weight: number;
  effects: BaseLifeTraitEffects;
}

export interface BaseLifeTraitsConfig {
  maxPerBase: number;
  chanceNonePct: number;
  table: BaseLifeTraitDef[];
}

export interface BaseLifeCapitalScaleConfig {
  enabled: boolean;
  slotMult: number;
  slotMax: number;
  gearMult: number;
  buildingCapacityMult: number;
  /** Capital storage amount (supply / materials) reserved for PHẦN 2 storage buildings. */
  storageCap: number;
  popCap: number;
  mkBelowMax: number;
}

export interface BaseLifeAutoBuildPolicyConfig {
  enabled: boolean;
  emergencySupply: number;
  emergencySiegeHpPct: number;
  emergencyReserveMonths: number;
  emergencyCooldownDays: number;
  overrideMinDays: number;
  holdDaysMigrated?: boolean;
}

export interface BaseLifeAutoBuildAidPriorityConfig {
  enabled: boolean;
  camp: number;
  siegeHpPct: number;
  supplyCritical: number;
  housingHighPct: number;
  supplyLow: number;
  deathMult: number;
  happinessBelow: number;
  unemploymentPct: number;
  basicLevel: number;
}

export interface BaseLifeAutoBuildAidConfig {
  enabled: boolean;
  budgetPctPerMonth: number;
  emergencyBudgetPctPerMonth: number;
  peacePolicyBonusPct: number;
  essentialLevel: number;
  emergencyLevel: number;
  reliefUpkeepMonths: number;
  priority?: BaseLifeAutoBuildAidPriorityConfig;
}

export interface BaseLifeAutoBuildConfig {
  enabled: boolean;
  everyDays: number;
  reserveUpkeepMonths: number;
  reserveDeficitMonths: number;
  supplyBelow: number;
  cancelPauseDays: number;
  priorityFrontline: string[];
  priorityInterior: string[];
  policy?: BaseLifeAutoBuildPolicyConfig;
  aid?: BaseLifeAutoBuildAidConfig;
}

export interface BaseLifeTradeConfig {
  enabled: boolean;
  hubTypes: BaseType[];
  maxRouteHops: number;
  baseIncome: number;
  perHopIncome: number;
  feederIncome: number;
  feederPerHop: number;
  typeMultPct: Partial<Record<BaseType, number>>;
  bandMultPct: Record<string, number>;
  pirateOnPathPct: number;
  pirateWeightOnRoutePct: number;
}

export type TradeRouteStatus = 'ok' | 'reduced' | 'blocked';

export type TradeRouteKind = 'backbone' | 'feeder';

export interface TradeRouteSnapshotEntry {
  a: string;
  b: string;
  path: string[];
  value: number;
  status: TradeRouteStatus;
  reason?: string;
  faction?: 'allied' | 'hostile';
  kind?: TradeRouteKind;
}

export interface PilotTradeRoutesState {
  month: number;
  routes: TradeRouteSnapshotEntry[];
}

export type StorytellerMode = 'deu_dan' | 'don_dap' | 'ngau_nhien';
export type WorldOpFaction = 'hostile' | 'allied';
export type WorldOpOrWorldFaction = WorldOpFaction | 'world';
export type WorldOpKind =
  | 'tong_tan_cong'
  | 'pha_hoai'
  | 'phan_cong'
  | 'chan_doan_tiep_te'
  | 'world_fx';
export type SabotageSubKind =
  | 'phong_toa_tiep_te'
  | 'gay_nhieu_radar'
  | 'tang_vien_tien_tuyen';
export type WorldOpSize = 'small' | 'big';
export type WorldOpStatus = 'countdown' | 'active' | 'countered' | 'ended';

export interface WorldFxEffects {
  maxShieldPct?: number;
  spRegenPct?: number;
  battleStartHpPct?: number;
  baseSiegeHpPerDayPct?: number;
  nmOutputPct?: number;
  critRatePct?: number;
  stealthEvaPct?: number;
  intelLevelDelta?: number;
  shieldRegenPct?: number;
  damagePct?: number;
  evaPct?: number;
  supplyDecayPct?: number;
  pirateChancePct?: number;
}

export interface WorldFxRowConfig {
  id: string;
  nameVi: string;
  nameEn: string;
  iconId: string;
  enabled: boolean;
  weight: number;
  durationDays: number;
  radiusHops: number;
  effects: WorldFxEffects;
}

export interface WorldFxConfig {
  enabled: boolean;
  chancePctPerDay: number;
  /** 0 = no limit */
  maxActive: number;
  rows: WorldFxRowConfig[];
}

export interface WorldOpRowConfig {
  id: WorldOpKind | string;
  nameVi: string;
  nameEn: string;
  enabled: boolean;
  weight: number;
  cost: number;
  size: WorldOpSize;
  countdownDays: number;
  durationDays: number;
  params: Record<string, number>;
}

export interface StorytellerConfig {
  enabled: boolean;
  mode: StorytellerMode;
  pointsPerDay: number;
  growthPctPerYear: number;
  doctrineMult: Record<EnemyDoctrineReserveKey, number>;
  policyMult: Record<string, number>;
  quietDaysAfterBig: number;
  quietDaysAfterSmall: number;
  maxActiveOps: number; // 0 = no limit
  ops: WorldOpRowConfig[];
}

export interface WorldOp {
  id: string;
  faction: WorldOpOrWorldFaction;
  kind: WorldOpKind | string;
  subKind?: SabotageSubKind;
  /** FX-CV-FREE-ALL PART A: WorldFx row id when kind === 'world_fx'. */
  fxId?: string;
  targetId: string;
  areaIds: string[];
  counterBaseId?: string;
  missionId?: string;
  /** EVENT2-A: Base that triggered a counter-attack reaction or source base. */
  sourceSectorId?: string;
  /** EVENT2-A: Assembled force count for a `phan_cong` counter-attack op. */
  forceCount?: number;
  /** EVENT2-A: Target convoy id for a `chan_doan_tiep_te` op. */
  convoyId?: string;
  startDay: number;
  activeFromDay: number;
  endDay: number;
  status: WorldOpStatus;
  params?: Record<string, number>;
}

export type SupplyConvoyStatus = 'in_transit' | 'ambushed' | 'arrived' | 'lost';

export interface SupplyConvoyAmbushByBand {
  rat_an_toan: number;
  an_toan: number;
  trung_binh: number;
  nguy_hiem: number;
  nguy_hiem_cao: number;
}

export interface SupplyConvoy {
  id: string;
  faction: WorldOpFaction;
  fromSectorId: string;
  toSectorId: string;
  path: string[];
  currentStepIndex: number;
  startDay: number;
  arrivalDay: number;
  totalDays: number;
  cargo: number;
  cargoInitial: number;
  cargoValueCr: number;
  status: SupplyConvoyStatus;
  ambushMissionId?: string;
  ambushBaseId?: string;
  ambushExpiresDay?: number;
  interceptMissionIds?: string[];
  lastTickDay?: number;
}

export interface SupplyConvoysConfig {
  enabled: boolean;
  triggerBelowSupply: number;
  targetSupply: number;
  daysPerHop: number;
  ambushByBand: SupplyConvoyAmbushByBand;
  pirateAmbushBonusPct: number;
  ambushMissionDays: number;
  ambushLossCargoPct: number;
  interceptLossCargoPct: number;
  interceptCreditSharePct: number;
}

export type FleetEventLeaderKind = 'gear' | 'mothership';
export type FleetEventLeaderAppears = 'final' | 'always';
export type FleetEventLeaderRow = 'any' | 'rear';
export type FleetEventFaction = 'pirate' | 'allied' | 'hostile';

export interface FleetEventRowConfig {
  id: string;
  enabled: boolean;
  name: string;
  bannerTemplate: string;
  leaderNames: string[];
  fleetNames: string[];
  leaderKind: FleetEventLeaderKind;
  leaderAppears: FleetEventLeaderAppears;
  leaderRow: FleetEventLeaderRow;
  poolStartMin: number;
  poolStartMax: number;
  poolMaxMult: number;
  battleMin: number;
  battleMax: number;
  battleCapMultOfBase: number;
  poolLossOnWinPct: number;
  poolGainOnLossPct: number;
  finalAt: number;
  growthAmount: number;
  growthEveryDays: number;
  defendWinBonus: number;
  retreatBonus: number;
  allowRetreat: boolean;
  leaderLevelPlus: number;
  leaderHpMult: number;
  prizeMult: number;
  escapePrizeMin: number;
  escapePrizeMax: number;
  stunStacks: number;
  durationDays: number;
  areaHops: number;
  spawnChancePctPerDay: number;
  pirateSpawnMult: number;
  tradeMultPct: number;
  convoyAmbushBonus: number;
  pauseTangVien: boolean;
  allowAllIn: boolean;
  allInLabel: string;
  /** EVENT2-C (mothership rows): world year gate, launch cost, max active per faction. */
  minWorldYear?: number;
  cost?: number;
  maxPerFaction?: number;
  /** EVENT2-C: Aura & defence & repair knobs (all editable in Admin). */
  auraExtraGear?: number;
  auraDmgPct?: number;
  hostDefendJoinPct?: number;
  hostDefendLowHpPct?: number;
  repairHpPctPerDay?: number;
  repairShieldPctPerDay?: number;
  recentBattleDays?: number;
  recentBattleRepairMultPct?: number;
  deathShieldLossPct?: number;
}

export interface FleetEventsConfig {
  enabled: boolean;
  rows: FleetEventRowConfig[];
}

export interface ActiveFleetEvent {
  id: string;
  rowId: string;
  faction: FleetEventFaction;
  name: string;
  leaderKind: FleetEventLeaderKind;
  leaderName: string;
  fleetName: string;
  centreSectorId: string;
  areaIds: string[];
  startDay: number;
  endDay: number;
  pool: number;
  poolStart: number;
  poolMax: number;
  /** Leader HP % carried over across attempts (1..100, 0 when killed). */
  leaderHpPct: number;
  /** Leader Shield % carried over (mothership, 0..100). */
  leaderShieldPct?: number;
  /** Mothership MK (1..10) when leaderKind === 'mothership'. */
  mk?: number;
  lastBattleDay?: number;
  lastGrowthDay?: number;
  finalMissionId?: string;
  status: 'active' | 'ended';
  endReason?: 'killed' | 'escaped' | 'expired';
}

export interface PilotFleetEventsState {
  active: ActiveFleetEvent[];
  history?: ActiveFleetEvent[];
  mothershipMk?: {
    allied: number;
    hostile: number;
  };
}

export interface StorytellerFactionState {
  points: number;
  quietUntilDay: number;
  ops: WorldOp[];
  history: WorldOp[];
}

export interface PilotStorytellerState {
  points: number;
  quietUntilDay: number;
  ops: WorldOp[];
  history: WorldOp[];
  worldFxOps?: WorldOp[];
  byFaction: {
    hostile: StorytellerFactionState;
    allied: StorytellerFactionState;
  };
}

export interface BattleWorldOpTag {
  id: string;
  kind: WorldOpKind | string;
  subKind?: SabotageSubKind;
  fxId?: string;
  faction?: WorldOpOrWorldFaction;
}


export interface BaseLifeNanoConfig {
  enabled: boolean;
  nameVi: string;
  shortVi: string;
  storageBase: number;
  capitalStorageBase: number;
  lootPerEnemyLevelMin: number;
  lootPerEnemyLevelMax: number;
  crPerNm: number;
  industryCrPerNm: number;
  marketFeePct: number;
  sharePctPerMonth: number;
  shareBelowPct: number;
}

export type BaseLifeTaxMode = 'manual' | 'auto';

export interface BaseLifeLastJobsGroupEntry {
  jobs: number;
  filled: number;
  output: number;
  rate: number;
  mode: BaseLifeTaxMode;
  tax: number;
  heavyWarn?: boolean;
}

export interface BaseLifeLastJobsMonth {
  workforce: number;
  unemploymentPct: number;
  stoppedBuildings: string[];
  groups: Record<BuildingJobGroup, BaseLifeLastJobsGroupEntry>;
  taxIncome: number;
  welfareCost: number;
  month?: number;
}

export interface BaseLifeJobsWelfareConfig {
  costPer1000PerMonth: number;
  cancelPctAt100: number;
  extraHappinessPer100Above200: number;
  maxLevelPct: number;
}

export interface BaseLifeJobsPurchaseTaxConfig {
  basePct: number;
  nationPct: number;
}

export interface BaseLifeJobsConfig {
  enabled: boolean;
  workforcePct: number;
  minStaffPct: number;
  outputPer1000: Record<BuildingJobGroup, number>;
  nationalTaxPct: Record<BuildingJobGroup, number>;
  localTaxMin: number;
  localTaxMax: number;
  autoTaxMin: number;
  autoTaxMax: number;
  heavyTaxWarnPct: number;
  autoStepPerMonth: number;
  autoLowerBelowHappiness: number;
  autoRaiseAboveHappiness: number;
  fundTargetMonths: number;
  welfare: BaseLifeJobsWelfareConfig;
  purchaseTax: BaseLifeJobsPurchaseTaxConfig;
  nationInterestEnabled: boolean;
}

export interface BaseLifeMoodBandTerms {
  rat_an_toan: number;
  an_toan: number;
  trung_binh: number;
  nguy_hiem: number;
  nguy_hiem_cao: number;
}

export interface BaseLifeMoodConfig {
  enabled: boolean;
  startHappiness: number;
  driftPerDay: number;
  bandTerm: BaseLifeMoodBandTerms;
  underAttackTerm: number;
  supplyPerPoint: number;
  taxPerPoint: number;
  unemploymentStepPct: number;
  unemploymentStepPoints: number;
  unrestWeight: number;
  strikeBelow: number;
  strikeOutputPct: number;
  enthusiasmAbove: number;
  enthusiasmOutputPct: number;
  attractionPerPoint: number;
  unhappyPushBelow: number;
  unhappyPushWeight: number;
  settleMonths: number;
  settledPushMult: number;
  initialSettledPct: number;
  unrestYearlyPct: number;
}

export interface BaseLifeMigration2Config {
  enabled: boolean;
  warStayPct: number;
  warStayHappyBonusMax: number;
  unemploymentPullPerPoint: number;
  jobsPushWeight: number;
  capitalBonusPct: number;
  daysPerHop: number;
  minTravelDays: number;
  outsideRefugeePctPerMonth: number;
  outsideRefugeeHops: number;
  policyAuto: boolean;
  reputationPerMonth: number;
  reputationAttractionPct: number;
  policyLoyaltyPoints: number;
  policyLoyaltyMonths: number;
}

export interface BaseRefugeeCampState {
  pop: number;
  openedDay: number;
  deathCarry?: number;
  lastReliefMonth?: number;
}

export interface BaseLifeCampFeedTier {
  upToPct: number;
  peoplePerCr: number;
}

export type SocialFundCampaignPurpose = 'quoc_phong' | 'cuu_tro' | 'xay_dung';

export type SocialFundCampaignActor = 'commander' | 'government';

export interface BaseSocialFundCampaignState {
  purpose: SocialFundCampaignPurpose;
  by: SocialFundCampaignActor;
  startDay: number;
  endDay: number;
  faction?: 'allied' | 'hostile';
}

export type BaseSocialFundTags = Partial<
  Record<SocialFundCampaignPurpose, number>
>;

export interface BaseLifeSocialFundConfig {
  enabled: boolean;
  nameVi: string;
  monthlyPoolPct: number;
  bizDonationPct: number;
  campShareDefaultPct: number;
  /** P2-12: Social fund campaign ("Kêu gọi ủng hộ") settings */
  campaignEnabled: boolean;
  campaignTakePct: number;
  campaignMonths: number;
  cooldownMonths: number;
  refuseBelowWillingness: number;
}

export interface BaseLifeCampConfig {
  enabled: boolean;
  feedTiers: BaseLifeCampFeedTier[];
  socialFund: BaseLifeSocialFundConfig;
  happinessPer10Pct: number;
  supplyDecayPer10Pct: number;
  deathRatePer10Pct: number;
  autoUpgradeFrontlinePct: number;
  autoUpgradeInteriorPct: number;
}

export interface BaseLifeTransportConfig {
  enabled: boolean;
  crewPerFleet: number;
  fleetsPerMk: number;
  logisticsTypes: BaseType[];
  capitalStartFleets: number;
  capitalPerModuleLevel: number;
  capitalPerMk: number;
  hubPerBac: number;
  logisticsCenterAtBac: number[];
}

export interface BaseLifeRelocationConfig {
  enabled: boolean;
  pctPerFleetPerDay: number;
  days: number;
  costPer100: number;
  consentBase: number;
  consentLowLoyalty: number;
  consentHappyTarget: number;
  consentPerHopMinus: number;
  consentMin: number;
  pirateLegDays: number;
  pirateLegPctMinus: number;
  dangerLegDays: number;
  ministryAuto: boolean;
}

export interface BaseLifeConfig {
  switches: BaseLifeSwitchesConfig;
  updateEveryDays: 1 | 3;
  maxCatchUpDays: number;
  newsSize: number;
  tiers: BaseLifeTierConfig[];
  startTierByType: Record<BaseType, number>;
  population: BaseLifePopulationConfig;
  security: BaseLifeSecurityConfig;
  clashes: BaseLifeClashesConfig;
  garrison: BaseLifeGarrisonConfig;
  chiVien: BaseLifeChiVienConfig;
  supply: BaseLifeSupplyConfig;
  economy: BaseLifeEconomyConfig;
  buildings: BaseLifeBuildingsConfig;
  traits: BaseLifeTraitsConfig;
  capitalScale?: BaseLifeCapitalScaleConfig;
  autoBuild?: BaseLifeAutoBuildConfig;
  trade?: BaseLifeTradeConfig;
  nano?: BaseLifeNanoConfig;
  jobs?: BaseLifeJobsConfig;
  mood?: BaseLifeMoodConfig;
  migration2?: BaseLifeMigration2Config;
  camp?: BaseLifeCampConfig;
  transport?: BaseLifeTransportConfig;
  relocation?: BaseLifeRelocationConfig;
  production?: BaseLifeProductionConfig;
}

export type BaseProductionSurplusMode = 'sell' | 'send';

export interface BaseLifeProductionConfig {
  enabled: boolean;
  crPerLevel: number;
  crPerHp: number;
  crPerShield: number;
  crPerAvg: number;
  nmPctOfCr: number;
  nmMin: number;
  saleMultPct: number;
  surplusMode: BaseProductionSurplusMode;
}

export interface NationGearSubsidyConfig {
  enabled: boolean;
  pct: number;
  /** 0 = no monthly cap. */
  budgetPerMonth: number;
}

export type NationRiskLevel = 'safe' | 'medium' | 'danger';

export type NationDomain =
  | 'military'
  | 'economy'
  | 'logistics'
  | 'civil'
  | 'intel';

export type NationInboxActionKey =
  | 'subsidy_over_cap'
  | 'evacuate_base'
  | 'refugee_relocation'
  | 'counter_offensive'
  | 'tax_change'
  | 'transfer_over_cap'
  | 'council_policy'
  | 'general_offensive'
  | 'abandon_base'
  | 'national_policy_change'
  | 'peace_truce'
  | 'spend_over_half_fund'
  | 'cmdr_help';

export type NationInboxKind =
  | 'subsidy'
  | 'council_policy'
  | 'council_op'
  | 'council_cmdr_share'
  | 'cmdr_help'
  | 'gear_aid'
  | 'base_event'
  | 'nation_event'
  | 'reinforce_request';

export interface BaseReinforceConfig {
  enabled: boolean;
  triggerReadyBelowPct: number;
  targetComfortPct: number;
  maxHops: number;
  stayDays: number;
  daysPerHop: number;
}

export type BaseReinforcementSourceKind = 'base' | 'capital_pool' | 'fleet';

export interface BaseReinforcementLot {
  id: string;
  fromSectorId: string;
  toSectorId: string;
  faction: 'allied' | 'hostile';
  sourceKind: BaseReinforcementSourceKind;
  sourceFleetId?: string;
  sourceFleetName?: string;
  count: number;
  originalCount: number;
  sentDay: number;
  arriveDay: number;
  departDay: number;
  status: 'in_transit' | 'stationed';
}

export interface NationSwitchesConfig {
  managers: boolean;
  hr: boolean;
  subsidyInbox: boolean;
  withdraw: boolean;
  policies: boolean;
  council: boolean;
  enemyLeaders: boolean;
  enemyManagers: boolean;
  battleFund: boolean;
  wpExchange: boolean;
  intelMerchant: boolean;
}

export interface NationManagersConfig {
  seatsByTier: number[];
  candidatesPerMonth: number;
  reserveSalaryPct: number;
  transferDays: number;
  unpaidMonthsToLeave: number;
  autoAssign: boolean;
  autoHireKeepFundPct: number;
  needWeights: Record<NationDomain, number>;
}

export interface NationInboxConfig {
  autoMaxPctOfFund: number;
  reservePct: number;
  deadlineDaysByKind: Record<NationInboxKind, number>;
  riskByAction: Record<NationInboxActionKey, NationRiskLevel>;
  historySize: number;
}

export interface NationWithdrawConfig {
  pctPerMonth: number;
  capPerMonth: number;
}

export interface NationPolicyEffect {
  key: string;
  value: number;
}

export interface NationPolicyDef {
  id: string;
  nameVi: string;
  nameEn: string;
  group?: PolicyGroup;
  conflictsWith?: string[];
  downsideVi?: string;
  downsideEn?: string;
  fleetPosture?: FleetPosture;
  effects: NationPolicyEffect[];
}

export interface NationPoliciesConfig {
  postureSlots: number;
  domesticSlots: number;
  slots: number;
  autoOffensiveAvgPct?: number;
  welfarePolicyApplied?: boolean;
  list: NationPolicyDef[];
}

export interface NationCouncilConfig {
  proposeEveryMonths: number;
  voteDays: number;
  domainLikes: Record<NationDomain, string[]>;
}

export interface NationEnemyWeightsConfig {
  calm: number;
  war: number;
  fund: number;
}

export interface EnemyLeaderPolicyProfile {
  specialty: string[];
  never: string[];
  specialtyMultPct?: number;
}

export type EnemyDoctrineReserveKey =
  | 'hieu_chien'
  | 'phong_thu'
  | 'kinh_te'
  | 'can_bang';

export interface NationEnemyEconomyReservePct {
  hieu_chien: number;
  phong_thu: number;
  kinh_te: number;
  can_bang: number;
}

export interface NationEnemyEconomyConfig {
  enabled: boolean;
  incomeMultPct: number;
  reservePctByDoctrine: NationEnemyEconomyReservePct;
  refillMaxPerMonth: number;
  supplyBuyBelow: number;
  battleFundEnabled: boolean;
}

export interface NationEnemyConfig {
  namePool: string[];
  voidNickname: string;
  termMonths: number;
  maxTerms: number;
  approvalThreshold: number;
  weights: NationEnemyWeightsConfig;
  fundHealthyAmount: number;
  doctrines: Record<string, NationPolicyEffect[]>;
  policyProfiles?: Record<string, EnemyLeaderPolicyProfile>;
  economy?: NationEnemyEconomyConfig;
}

export interface NationBattleFundKindShare {
  crMin: number;
  crMax: number;
  wpMin: number;
  wpMax: number;
}

export interface NationBattleFundConfig {
  shareByKind: Record<BattleKind, NationBattleFundKindShare>;
  taxCrPct: number;
  taxWpPct: number;
  capCrPerBaseMonth: number;
  capWpPerBaseMonth: number;
  baseWpMonthlyMult?: number;
}

export interface NationWpExchangeQuotaRule {
  base: number;
  perLevel: number;
  perTier: number;
}

export interface NationWpExchangeConfig {
  rateCrPerWp: number;
  normal: NationWpExchangeQuotaRule;
  capital: NationWpExchangeQuotaRule;
  totalCapRatio: number;
  autoCoverDeficit: boolean;
}

export interface NationBaseAidConfig {
  maxPctOfFund: number;
}

export type IntelFeatureKey =
  | 'mgrName'
  | 'mgrPortrait'
  | 'mgrEffects'
  | 'mgrStats'
  | 'mgrOrigin'
  | 'mgrQuote'
  | 'leaderDoctrine'
  | 'leaderApproval'
  | 'bagRecovery'
  | 'bagFull'
  | 'baseGarrison'
  | 'baseSiege'
  | 'baseBuildings'
  | 'baseSecurity'
  | 'baseBuffRank'
  | 'baseBuffReason';

export interface NationIntelFeatureRow {
  key: IntelFeatureKey;
  minLevel: 1 | 2 | 3;
  enabled: boolean;
}

export interface NationIntelMerchantWeightsConfig {
  l2: number;
  l3: number;
  leader: number;
}

export interface NationIntelMerchantDurationConfig {
  l2: number;
  l3: number;
  leader: number;
}

export interface NationIntelMerchantSummonConfig {
  enabled: boolean;
  cooldownMonths: number;
  minItems: number;
}

export interface NationIntelMerchantConfig {
  appearChancePctPerDay: number;
  bonusPerHeldBasePct: number;
  bonusCapPct: number;
  stayDays: number;
  pauseDays: number;
  minStayAfterBattleDays: number;
  itemsMin: number;
  itemsMax: number;
  peakChancePct: number;
  peakExtraMin: number;
  peakExtraMax: number;
  weights: NationIntelMerchantWeightsConfig;
  shiftPerHeldBasePts: number;
  shiftCapPts: number;
  maxHops: number;
  durationDays: NationIntelMerchantDurationConfig;
  basePriceCr: number;
  basePriceWp: number;
  multL3: number;
  multLeader: number;
  summon: NationIntelMerchantSummonConfig;
}

export interface NationCentralBudgetConfig {
  enabled: boolean;
  cr: number;
  wp: number;
}

export interface NationInitConfig {
  enabled: boolean;
  nationCr: number;
  nationWp: number;
  baseSeedCrByTier: [number, number, number, number, number];
  centralBudget: NationCentralBudgetConfig;
}

export interface NationConfig {
  switches: NationSwitchesConfig;
  managers: NationManagersConfig;
  inbox: NationInboxConfig;
  withdraw: NationWithdrawConfig;
  ledgerSize: number;
  policies: NationPoliciesConfig;
  council: NationCouncilConfig;
  enemy: NationEnemyConfig;
  managerEffects?: Record<string, NationPolicyEffect[]>;
  battleFund: NationBattleFundConfig;
  wpExchange: NationWpExchangeConfig;
  baseAid?: NationBaseAidConfig;
  intelFeatures?: NationIntelFeatureRow[];
  intelDefaultsV2?: boolean;
  intelBaseBuffRowsAdded?: boolean;
  intelMerchant?: NationIntelMerchantConfig;
  init?: NationInitConfig;
  gearSubsidy?: NationGearSubsidyConfig;
}

export interface ReinforcementsRange {
  min: number;
  max: number;
}

export interface ReinforcementsConfig {
  enabled: boolean;
  byBaseType: Record<BaseType, ReinforcementsRange>;
}

export type CardShopChestKind = 'active' | 'passive';

export interface CardShopChestsConfig {
  enabled: boolean;
  factor: number;
  priceMult: number;
}

export interface CardShopKindConfig {
  baseRatePct: number;
  stepPct: number;
  stepLevels: number;
  minRatePct: number;
}

export interface CardShopConfig {
  enabled: boolean;
  active: CardShopKindConfig;
  passive: CardShopKindConfig;
  chests?: CardShopChestsConfig;
}

export interface MonthlyEconomyConfig {
  salaryBaseWp: number;
  salaryPerBaseWp: number;
  coefBase: number;
  coefStepPct: number;
  coefEveryPct: number;
  homeMedalMin: number;
  homeMedalMax: number;
  subBaseMedalMin: number;
  subBaseMedalBaseMax: number;
  subBaseMedalStepPerDecile: number;
  tier3Pct: number;
  tier3Count: number;
  tier4Pct: number;
  tier4Count: number;
  tier5Pct: number;
  tier5Count: number;
}

export type TierTuple5 = [number, number, number, number, number];

export type MedalId =
  | 'medal_t1'
  | 'medal_t2'
  | 'medal_t3'
  | 'medal_t4'
  | 'medal_t5';

export interface MedalsConfig {
  wp: TierTuple5;
  blackMarketRatePct: number;
  blackMarketWeights: TierTuple5;
  blackMarketCreditPerWp: number;
}

export interface BlackMarketMedalOffer {
  id: string;
  kind: 'medal';
  medalId: MedalId;
  tier: 1 | 2 | 3 | 4 | 5;
  wpValue: number;
  creditPrice: number;
  soldOut: boolean;
}

export interface CardTiersConfig {
  exp: {
    values: TierTuple5;
    maxLevels: TierTuple5;
  };
  credit: {
    values: TierTuple5;
  };
  wp?: {
    values: TierTuple5;
  };
  previewWastePct: number;
}

export type StarterEventEntryType =
  | 'card_credit'
  | 'card_exp'
  | 'card_wp'
  | 'medal'
  | 'voucher_credit'
  | 'voucher_exp'
  | 'buff_card'
  | 'supply'
  | 'mystery_box';

export interface StarterEventEntry {
  type: StarterEventEntryType;
  value: number;
  qty: number;
  refId?: string;
}

export type StarterEventMode = 'oncePerSave' | 'perGear';

export interface StarterEventConfig {
  enabled: boolean;
  mode: StarterEventMode;
  entries: StarterEventEntry[];
}

export interface BaseSiegePoolMax {
  maxShield: number;
  maxHp: number;
}

export interface BaseSiegeRegenConfig {
  idleMonths: number;
  shieldPct: number;
  hpPct: number;
}

export interface BaseSiegeRepairTierConfig {
  amountPct: number;
  costBase: number;
  costPerGearLevel: number;
}

export interface BaseSiegeRepairConfig {
  hp: BaseSiegeRepairTierConfig;
  shield: BaseSiegeRepairTierConfig;
  cooldownMonths: number;
}

export interface BaseSiegeRaidConfig {
  enabled?: boolean;
  shieldDamage: number;
  hpDamage: number;
}

export interface BaseSiegeConfig {
  byType: Record<BaseType, BaseSiegePoolMax>;
  shieldDamagePerWin: number;
  hpDamagePerWin: number;
  hpCoefPct: number;
  hpCoefMaxPct: number;
  winnerWeight: number;
  pointValue: number;
  floorPct: number;
  capPct: number;
  skirmishPct: number;
  regen: BaseSiegeRegenConfig;
  repair: BaseSiegeRepairConfig;
  raid: BaseSiegeRaidConfig;
}

export interface SupplyRewardSourceConfig {
  chancePct: number;
  qtyMin: number;
  qtyMax: number;
}

export interface SupplyCrateRewardsConfig {
  typesMin: number;
  typesMax: number;
  qtyMin: number;
  qtyMax: number;
}

export interface SupplyRewardsConfig {
  minTier: number;
  maxTier: number;
  victory: SupplyRewardSourceConfig;
  mission: SupplyRewardSourceConfig;
  event: SupplyRewardSourceConfig;
  crate: SupplyCrateRewardsConfig;
}

export interface BattleRewardsConfig {
  supportMaxLevel: number;
  supportExpPerLevelPct: number;
  supportCreditWpPerLevelPct: number;
  defeatExpPct: number;
  defeatCreditPct: number;
  defeatWpPct: number;
  defeatMaxPctOfVictory: number;
  retreatRewardPct: number;
}

export interface RepairFeeTierConfig {
  subsidyLevel: number;
  subsidyMax: number;
  hpCoef: number;
  shieldCoef: number;
}

export interface BattlePenaltyConfig {
  retreatFreeLevel: number;
  retreatExpPenaltyPct: number;
  retreatShortfallExtraCreditPct: number;
  retreatWpPenaltyPct: number;
  defeatFreeLevel: number;
  defeatExpPenaltyFactor: number;
  repairDefeat: RepairFeeTierConfig;
  repairRetreat: RepairFeeTierConfig;
}

export interface PassiveSlotsConfig {
  initial: number;
  everyLevels: number;
  max: number;
}

export interface ActiveSlotsConfig {
  initial: number;
  everyLevels: number;
  max: number;
}

export type NpcSupplyKitFamily = 'hp_kit' | 'shield_kit' | 'sp_kit';

export interface NpcSupplyConfig {
  enabled: boolean;
  typesMin: number;
  typesMax: number;
  qtyMin: number;
  qtyMax: number;
  noSupplyChance: {
    mob: number;
    boss: number;
  };
  thresholds: {
    hp: number;
    shield: number;
    sp: number;
  };
  losingGap: number;
  losingBonus: number;
  winningCut: number;
  emergency: {
    enabled: boolean;
    minRound: number;
    gap: number;
    minSectorSupply: number;
  };
  sector: {
    drainPerBattle: number;
    regenPerMonth: number;
    minQtyFactor: number;
    maxExtraEmptyChance: number;
    enemyScarcityWeight: number;
  };
  baseStatusMult: Record<BaseStatus, number>;
  tierOffset: {
    Standard: number;
    Hard: number;
    Elite: number;
    boss: number;
    event: number;
  };
  kindMult: Record<CombatSide, Record<BattleKind, number>>;
  diffMult: Record<SectorDifficulty, number>;
  bossQtyMult: number;
  underdogRatio: number;
  familyWeights: {
    drone: Partial<Record<NpcSupplyKitFamily, number>>;
    gunship: Partial<Record<NpcSupplyKitFamily, number>>;
    sniper: Partial<Record<NpcSupplyKitFamily, number>>;
    repair_ship: Partial<Record<NpcSupplyKitFamily, number>>;
    ally: Partial<Record<NpcSupplyKitFamily, number>>;
  };
}

export interface StealthConfig {
  lidarDetectMin: number;
  lidarDetectMax: number;
}

export interface TurnPhaseConfig {
  maxStep2PerTurn: number;
}

export interface PrestageConfig {
  enabled: boolean;
  countdownSec: number;
  groupFromSize?: number;
  enemyBagHintLevel?: number;
  enemyBagCountLevel?: number;
}

export interface PrestageState {
  active: boolean;
  appliedByUnit: Record<string, string[]>;
  /** BR-11: whether allied spare GEAR join this battle (default true). */
  useSpareGear?: boolean;
  /** BR-11: allied spare units temporarily removed while switch is off during prestage. */
  stashedSpareUnits?: CombatUnit[];
  /** BR-11: original ally forceRows snapshot before spares were toggled off. */
  stashedAllyForceRows?: BattleForceCommitRow[];
  /** BR-11: original turnOrder snapshot before spares were toggled off. */
  stashedTurnOrder?: string[];
}

export interface FluxTransferLevelRule {
  targets: number;
  pct: number;
  fee: number;
}

export interface FluxTransferConfig {
  levels: FluxTransferLevelRule[];
  minPerLevel?: number;
  allySpBelowPct?: number;
  keepSelfPct?: number;
}

export interface PirateSizeWeights {
  4: number;
  6: number;
  8: number;
}

export interface PiratesConfig {
  enabled: boolean;
  maxActive: number;
  spawnChancePerMonth: number;
  ensureOneWhenIdle: boolean;
  sizeWeights: PirateSizeWeights;
  expiryMonths: number;
  rewardMult: number;
}

export interface PirateIncident {
  id: string;
  nodeId: string;
  size: BattleSize;
  createdMonth: number;
  expiresMonth: number;
}

export type EventModifierTarget =
  | 'exp'
  | 'credits'
  | 'wp'
  | 'damage'
  | 'def'
  | 'hp'
  | 'shield'
  | 'spRegen'
  | 'critRate'
  | 'dropRate'
  | 'shopPrice'
  | 'enemyCount'
  | 'enemyGear'
  | 'merchantUpgradePct'
  | 'merchantExtraItems'
  | 'ifPoints'
  | 'raidBoxRate';

export type EventModifierSide = 'player' | 'enemy' | 'both';

export interface EventModifier {
  target: EventModifierTarget;
  percent: number;
  side: EventModifierSide;
}

export type EventScope = 'global' | { base: string } | { region: string };

export type EventDuration =
  | { kind: 'combats'; n: number; deadlineAt?: number }
  | { kind: 'window'; startAt: number; endAt: number }
  | { kind: 'weekly'; days: number[]; start: string; lengthMin: number }
  | {
      kind: 'worldMonths';
      activeMonths: number;
      cooldownMonths: number;
      offsetMonths: number;
      repeat: boolean;
    }
  | { kind: 'untilOff' };

export type EventLayer = 'world' | 'nation' | 'base';

export type EventFactionScope = 'both' | 'allied' | 'hostile';

export type EventTriggerKind =
  | 'calendar'
  | 'auto'
  | 'random'
  | 'paid'
  | 'card'
  | 'council';

export interface EventCalendarRule {
  /** 1..12 month of year */
  month: number;
  /** Optional 1..daysPerMonth inclusive start day (default 1) */
  fromDay?: number;
  /** Optional 1..daysPerMonth inclusive end day (default daysPerMonth) */
  toDay?: number;
}

export interface EventScaleDef {
  id: string;
  nameVi: string;
  nameEn: string;
  effectMult: number;
  feeMult: number;
}

export interface EventSystemConfig {
  enabled: boolean;
  councilIntervalMonths: number;
  councilScandalEndFundPct: number;
  aiMaxScaleFundPct: number;
  frontlineLossThreshold: number;
  baseEventChancePct: number;
  baseEventCardDeadlineDays: number;
  baseAutoFundMonthsUpkeep: number;
  festivalPeoplePerCr: number;
  medicinePeoplePerCr: number;
  spyExchangeCr: number;
  spyInterrogateIntelLevel: number;
  spyInterrogateDays: number;
  securityMonthBaseFee: number;
  securityMonthStationedFee: number;
  securityMonthEliteFee: number;
  securityMonthExtendDays: number;
  shoppingMonthFundMinNormal: number;
  shoppingMonthFundMinBig: number;
  shoppingMonthFundMinHuge: number;
  quocKhanhMonth: number;
}

export interface EventInstance {
  id: string;
  rowId: string;
  layer: EventLayer;
  faction: EventFactionScope;
  sectorId?: string;
  affectedSectorIds?: string[];
  startDay: number;
  endDay: number;
  scale?: string;
  choice?: string;
  targetBuildingId?: string;
  extendedFleetIds?: string[];
  meta?: Record<string, number | string | boolean>;
}

export interface GameEvent {
  id: string;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn?: string;
  iconId: string;
  enabled: boolean;
  modifiers: EventModifier[];
  scope: EventScope;
  duration: EventDuration;
  createdBy: 'sys' | 'mods';
  priority: number;
  winOnly?: boolean;
  startAfterMonths?: number;
  /** RAID-1-ENGINE: World day anchor set when an event is reactivated (worldMonths / startAfterMonths count from here). */
  anchorWorldDay?: number;
  /** EVENT3-ALL: Event layer (existing rows default 'world'; sys_national_support/starter default 'nation'). */
  layer?: EventLayer;
  /** EVENT3-ALL: Faction applicability ('both' | 'allied' | 'hostile'). */
  faction?: EventFactionScope;
  /** EVENT3-ALL: Trigger kind. */
  trigger?: EventTriggerKind;
  /** EVENT3-ALL: Base/nation/world effect rows routed through baseEffects provider 'event'. */
  baseEffects?: NationPolicyEffect[];
  /** EVENT3-ALL: Fixed annual calendar window (month 1..12, optional fromDay..toDay). */
  calendar?: EventCalendarRule;
  /** EVENT3-ALL: Duration in game months for random/auto/paid/council events. */
  durationMonths?: number;
  /** EVENT3-ALL: Duration in game days (overrides durationMonths when set, e.g. 15 or 30). */
  durationDays?: number;
  /** EVENT3-ALL: Monthly random trigger chance % (0..100). */
  chancePerMonth?: number;
  /** EVENT3-ALL: Yearly random trigger chance % (0..100). */
  chancePerYear?: number;
  /** EVENT3-ALL: Base opening fee in CR (before scale feeMult). */
  feeCr?: number;
  /** EVENT3-ALL: Cooldown in game months before same row can start again. */
  cooldownMonths?: number;
  /** EVENT3-ALL: Repeat penalty window in days (e.g. 90 days -> fee x2). */
  repeatPenaltyDays?: number;
  /** EVENT3-ALL: Selection weight for random base event roll (default 10). */
  weight?: number;
  /** EVENT3-ALL: Good/bad polarity for base event weight multipliers. */
  polarity?: 'good' | 'bad' | 'neutral';
  /** EVENT3-ALL: Hop radius around center sector (e.g. 2 for mua_thien_thach). */
  radiusHops?: number;
  /** EVENT3-ALL: True when baseEffects apply only to frontline bases (e.g. ung_ho_tien_tuyen). */
  frontOnly?: boolean;
  /** EVENT3-ALL: Building id required at base to open this paid event (e.g. xuong_che_tao). */
  needsBuildingId?: string;
  /** EVENT3-ALL: People per 1 CR for population-scaled fee (e.g. 100 for to_chuc_le_hoi). */
  peoplePerCr?: number;
}

export interface EventCapRule {
  maxPct: number;
  minPct: number;
}

export interface PilotEventStateEntry {
  remainingCombats?: number;
  skipped?: boolean;
}

export interface BattleRewardBonusLine {
  sourceId: string;
  sourceNameVi: string;
  sourceNameEn: string;
  target: 'exp' | 'credits' | 'wp';
  percent: number;
  delta: number;
}

export interface BattleRewardBonusTotals {
  exp: number;
  credits: number;
  wp: number;
}

export type MysteryBoxGradeId = 'thuong' | 'hiem' | 'huyen_thoai' | 'than_thoai';

export type MysteryBoxContentId =
  | 'vat_tu'
  | 'module'
  | 'the'
  | 'the_chien_cong'
  | 'the_exp'
  | 'the_credit'
  | 'the_buff'
  | 'nano';

export type MysteryBoxOverflowMode = 'sell' | 'lost';

export interface MysteryBoxGradeConfig {
  jackpotPct: number;
  normalTierWeights: Record<number, number>;
  jackpotTierWeights: Record<number, number>;
  amountMin: number;
  amountMax: number;
}

export interface MysteryBoxRowOverrides {
  jackpotPct?: number;
  normalTierWeights?: Record<number, number>;
  jackpotTierWeights?: Record<number, number>;
  amountMin?: number;
  amountMax?: number;
  familyWeights?: Record<string, number>;
}

export interface MysteryBoxWpShopConfig {
  sell: boolean;
  priceWp: number;
  ratePct: number;
  stockMin: number;
  stockMax: number;
}

export interface MysteryBoxRow {
  id: string;
  grade: MysteryBoxGradeId;
  content: MysteryBoxContentId;
  enabled: boolean;
  overrides?: MysteryBoxRowOverrides;
  wpShop: MysteryBoxWpShopConfig;
}

export interface MysteryBoxesConfig {
  enabled: boolean;
  overflow: MysteryBoxOverflowMode;
  grades: Record<MysteryBoxGradeId, MysteryBoxGradeConfig>;
  rows: MysteryBoxRow[];
  nanoTierRanges?: Record<number, { min: number; max: number }>;
}

export interface GearStockBucket {
  level: number;
  count: number;
}

export type GearBuyerKind = 'base' | 'chi_huy' | 'nation';

export interface GearEscortComboConfig {
  id: string;
  nameVi: string;
  nameEn: string;
  count: number;
  discountPct: number;
  capitalOnly?: boolean;
}

export interface GearMarketConfig {
  enabled: boolean;
  baseMarkupPct: number;
  minDemandMultPct: number;
  maxDemandMultPct: number;
  spareReservePct: number;
  warehouseBaseCap: number;
  warehouseCapPerLevel: number;
  boardVisibilityHopsNoHub: number;
  /** 0 = auto; > 0 = global Admin manual % price override until reset. */
  manualPricePct: number;
  vatPct: number;
  escortNormalBase: number;
  escortNormalPlusPct: number;
  escortVssBase: number;
  escortVssPlusPct: number;
  escortExtraCostPerGear: number;
  vssTravelPerGearHop: number;
  vssTravelPlusPct: number;
  vssDaysPerHop: number;
  vssRatioStart: number;
  vssRatioStep: number;
  vssRatioStepYears: number;
  vssRatioMax: number;
  combos: GearEscortComboConfig[];
  ambushStrengthMin: number;
  ambushStrengthMax: number;
  ambushLossCargoPct: number;
  ambushMissionDays: number;
  shipmentDaysPerHop: number;
}

export type GearShipmentStatus =
  | 'waiting_transport'
  | 'waiting_vss'
  | 'in_transit'
  | 'ambushed'
  | 'arrived'
  | 'lost';

export interface GearShipment {
  id: string;
  faction: WorldOpFaction;
  buyerKind: GearBuyerKind;
  fromSectorId: string;
  toSectorId: string;
  gearLevel: number;
  cargo: number;
  cargoInitial: number;
  unitPriceCr: number;
  totalPaidCr: number;
  path: string[];
  currentStepIndex: number;
  startDay: number;
  departDay: number;
  arrivalDay: number;
  totalDays: number;
  escortName: string;
  escortComboId?: string;
  escortSellerPatrolUsed: number;
  escortHiredCount: number;
  escortTotalCount: number;
  escortRemaining: number;
  vssFleetId?: string;
  vssGearCount?: number;
  vssStagingArrivalDay?: number;
  transportOrderId?: string;
  status: GearShipmentStatus;
  ambushStrength?: number;
  ambushMissionId?: string;
  ambushBaseId?: string;
  ambushExpiresDay?: number;
  lastTickDay?: number;
}

// ---- FX-CV-FREE-ALL PART C: Civil Force (Freelancers) ----

export type CivilHistoryCategory =
  | 'tuyen'
  | 'nghi_viec'
  | 'dieu_chuyen'
  | 'tot_nghiep'
  | 'thue_nhiem_vu';

export interface BaseFreelancersState {
  idle: number;
  contracted: number;
  onMission: number;
  wageMode?: 'auto' | 'manual';
  manualWage?: number;
  /** Default true: "Chính quyền tự tuyển dân sự" */
  autoRecruit?: boolean;
  /** Per-mission hires this month */
  monthlyMissionHires?: number;
  /** Consecutive unpaid wage months */
  unpaidMonths?: number;
  /** Monthly graduation counters for Base screen sources readout */
  lastMonthAcademyGrad?: number;
  lastMonthCivilGrad?: number;
  /** Marks one-time migration from legacy life.support.ready completed */
  migratedFromSupport?: boolean;
}

export interface CivilSecurityFactors {
  rat_an_toan: number;
  an_toan: number;
  trung_binh: number;
  nguy_hiem: number;
  nguy_hiem_cao: number;
}

export interface CivilForceConfig {
  enabled: boolean;
  civilFirst: boolean;
  graduatesPerLevelMonth: number;
  civilGraduatesPerLevelMonth: number;
  civilPromoteChancePct: number;
  civilTargetPct: number;
  civilLevelOffset: number;
  missionFeePerGear: number;
  securityFactors: CivilSecurityFactors;
  hopPenalty: number;
  daysPerHop: number;
  nationBonusPct: number;
}

export interface CivilOpening {
  id: string;
  sectorId: string;
  faction: 'allied' | 'hostile';
  needCount: number;
  wageMonth: number;
  postedBy: 'government' | 'commander' | 'nation';
  nationBonusPerPilot?: number;
  createdDay: number;
}

export interface CivilTransitLot {
  id: string;
  kind: 'hire' | 'transfer';
  fromSectorId: string;
  toSectorId: string;
  faction: 'allied' | 'hostile';
  count: number;
  wageMonth: number;
  nationBonusPerPilot?: number;
  sentDay: number;
  arriveDay: number;
}

export interface PilotCivilForceState {
  openings: CivilOpening[];
  transit: CivilTransitLot[];
}

export type BaseTab = 'gear' | 'warehouse' | 'garage' | 'skill' | 'shop' | 'map' | 'command' | 'fleets' | 'library';

export type ScreenState = 'TITLE' | 'HANGAR' | 'SHOP' | 'BATTLE';
