import {
  Archive,
  BadgeInfo,
  BatteryCharging,
  BellRing,
  Bot,
  Box,
  Boxes,
  Bug,
  CalendarDays,
  Castle,
  CircleDot,
  Clock,
  Coins,
  Compass,
  Cpu,
  CreditCard,
  Dices,
  Flag,
  Flame,
  FlaskConical,
  Gauge,
  Gift,
  Globe,
  Landmark,
  Languages,
  Layers,
  LayoutGrid,
  ListChecks,
  Map,
  Medal,
  MessageSquare,
  Package,
  PackageCheck,
  PackagePlus,
  PartyPopper,
  PencilRuler,
  Percent,
  Radio,
  Receipt,
  Save,
  ScrollText,
  Search,
  Settings2,
  ShieldAlert,
  ShieldHalf,
  ShieldPlus,
  ShoppingBag,
  ShoppingCart,
  Skull,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  SquarePlus,
  Store,
  Swords,
  Tag,
  Ticket,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Truck,
  Type,
  User,
  Users,
  WandSparkles,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import rawAdminTheme from '../../data/adminTheme.json';
import type { TranslationKey } from '../../i18n/en';

export type AdminThemeTabId =
  | 'pilot'
  | 'items'
  | 'starter'
  | 'shop'
  | 'skills'
  | 'battle'
  | 'campaign'
  | 'baselife'
  | 'nation'
  | 'formation'
  | 'system'
  | 'display';

export type AdminGroupId =
  | 'battle-rules'
  | 'battle-resources'
  | 'battle-rewards'
  | 'battle-npc'
  | 'skill-editor'
  | 'skill-slots'
  | 'shop-goods'
  | 'shop-supply'
  | 'shop-cards'
  | 'world'
  | 'world-bases'
  | 'baselife-switches'
  | 'baselife-tiers'
  | 'baselife-population'
  | 'baselife-security'
  | 'baselife-garrison'
  | 'baselife-economy'
  | 'baselife-buildings'
  | 'nation-switches'
  | 'nation-managers'
  | 'nation-inbox'
  | 'nation-policies'
  | 'nation-enemy'
  | 'nation-fund'
  | 'display'
  | 'tools'
  | 'system'
  | 'pilot'
  | 'items'
  | 'starter'
  | 'formation';

export interface SanitizedAdminTheme {
  tabs: Record<string, string>;
  groups: Record<string, string>;
  fallback: string;
}

const DEFAULT_FALLBACK_HEX = '#94a3b8';
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function sanitizeAdminThemeColor(
  value: unknown,
  fallback: string = DEFAULT_FALLBACK_HEX
): string {
  const safeFallback =
    typeof fallback === 'string' && HEX_COLOR_RE.test(fallback.trim())
      ? fallback.trim()
      : DEFAULT_FALLBACK_HEX;
  if (typeof value !== 'string') return safeFallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : safeFallback;
}

function sanitizeColorMap(
  input: unknown,
  fallback: string
): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    out[key] = sanitizeAdminThemeColor(val, fallback);
  }
  return out;
}

export function resolveAdminTheme(raw: unknown): SanitizedAdminTheme {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const fallback = sanitizeAdminThemeColor(obj.fallback, DEFAULT_FALLBACK_HEX);
  return {
    tabs: sanitizeColorMap(obj.tabs, fallback),
    groups: sanitizeColorMap(obj.groups, fallback),
    fallback,
  };
}

export const ADMIN_THEME: SanitizedAdminTheme = resolveAdminTheme(rawAdminTheme);

export function getAdminTabColor(
  id: string,
  theme: SanitizedAdminTheme = ADMIN_THEME
): string {
  return sanitizeAdminThemeColor(theme.tabs[id], theme.fallback);
}

export function getAdminGroupColor(
  id: string,
  theme: SanitizedAdminTheme = ADMIN_THEME
): string {
  return sanitizeAdminThemeColor(theme.groups[id], theme.fallback);
}

export interface AdminTabMetaEntry {
  icon: LucideIcon;
  color: string;
}

export const ADMIN_TAB_META: Record<AdminThemeTabId, AdminTabMetaEntry> = {
  pilot: { icon: User, color: getAdminTabColor('pilot') },
  items: { icon: Package, color: getAdminTabColor('items') },
  starter: { icon: Layers, color: getAdminTabColor('starter') },
  shop: { icon: ShoppingBag, color: getAdminTabColor('shop') },
  skills: { icon: Sparkles, color: getAdminTabColor('skills') },
  battle: { icon: Swords, color: getAdminTabColor('battle') },
  campaign: { icon: Flag, color: getAdminTabColor('campaign') },
  baselife: { icon: Castle, color: getAdminTabColor('baselife') },
  nation: { icon: Landmark, color: getAdminTabColor('nation') },
  formation: { icon: LayoutGrid, color: getAdminTabColor('formation') },
  system: { icon: Wrench, color: getAdminTabColor('system') },
  display: { icon: WandSparkles, color: getAdminTabColor('display') },
};

export interface AdminGroupMetaEntry {
  color: string;
  icon: LucideIcon;
}

export const ADMIN_GROUPS: Record<AdminGroupId, AdminGroupMetaEntry> = {
  'battle-rules': { color: getAdminGroupColor('battle-rules'), icon: Swords },
  'battle-resources': { color: getAdminGroupColor('battle-resources'), icon: Zap },
  'battle-rewards': { color: getAdminGroupColor('battle-rewards'), icon: Trophy },
  'battle-npc': { color: getAdminGroupColor('battle-npc'), icon: Bot },
  'skill-editor': { color: getAdminGroupColor('skill-editor'), icon: Sparkles },
  'skill-slots': { color: getAdminGroupColor('skill-slots'), icon: Layers },
  'shop-goods': { color: getAdminGroupColor('shop-goods'), icon: Tag },
  'shop-supply': { color: getAdminGroupColor('shop-supply'), icon: Box },
  'shop-cards': { color: getAdminGroupColor('shop-cards'), icon: Ticket },
  world: { color: getAdminGroupColor('world'), icon: Globe },
  'world-bases': { color: getAdminGroupColor('world-bases'), icon: Castle },
  'baselife-switches': {
    color: getAdminGroupColor('baselife-switches'),
    icon: SlidersHorizontal,
  },
  'baselife-tiers': {
    color: getAdminGroupColor('baselife-tiers'),
    icon: Castle,
  },
  'baselife-population': {
    color: getAdminGroupColor('baselife-population'),
    icon: Users,
  },
  'baselife-security': {
    color: getAdminGroupColor('baselife-security'),
    icon: ShieldHalf,
  },
  'baselife-garrison': {
    color: getAdminGroupColor('baselife-garrison'),
    icon: ShieldPlus,
  },
  'baselife-economy': {
    color: getAdminGroupColor('baselife-economy'),
    icon: Coins,
  },
  'baselife-buildings': {
    color: getAdminGroupColor('baselife-buildings'),
    icon: Boxes,
  },
  'nation-switches': {
    color: getAdminGroupColor('nation-switches'),
    icon: SlidersHorizontal,
  },
  'nation-managers': {
    color: getAdminGroupColor('nation-managers'),
    icon: Users,
  },
  'nation-inbox': {
    color: getAdminGroupColor('nation-inbox'),
    icon: Coins,
  },
  'nation-policies': {
    color: getAdminGroupColor('nation-policies'),
    icon: ScrollText,
  },
  'nation-enemy': {
    color: getAdminGroupColor('nation-enemy'),
    icon: Skull,
  },
  'nation-fund': {
    color: getAdminGroupColor('nation-fund'),
    icon: Coins,
  },
  display: { color: getAdminGroupColor('display'), icon: WandSparkles },
  tools: { color: getAdminGroupColor('tools'), icon: FlaskConical },
  system: { color: getAdminGroupColor('system'), icon: Wrench },
  pilot: { color: getAdminGroupColor('pilot'), icon: User },
  items: { color: getAdminGroupColor('items'), icon: Package },
  starter: { color: getAdminGroupColor('starter'), icon: Layers },
  formation: { color: getAdminGroupColor('formation'), icon: LayoutGrid },
};

export interface AdminSectionMetaEntry {
  icon: LucideIcon;
  group: AdminGroupId;
  tab: AdminThemeTabId;
  titleKey: TranslationKey;
  descKey: TranslationKey;
}

export const ADMIN_SECTION_META: Record<string, AdminSectionMetaEntry> = {
  // pilot / pilot
  'pilot-level-exp': {
    icon: TrendingUp,
    group: 'pilot',
    tab: 'pilot',
    titleKey: 'admin.pilotSection.levelExp.title',
    descKey: 'admin.pilotSection.levelExp.desc',
  },
  'pilot-stats-gears': {
    icon: Sliders,
    group: 'pilot',
    tab: 'pilot',
    titleKey: 'admin.pilotSection.statsGears.title',
    descKey: 'admin.pilotSection.statsGears.desc',
  },
  'pilot-currency': {
    icon: Coins,
    group: 'pilot',
    tab: 'pilot',
    titleKey: 'admin.pilotSection.currency.title',
    descKey: 'admin.pilotSection.currency.desc',
  },

  // items / items
  'inventory-capacity': {
    icon: Archive,
    group: 'items',
    tab: 'items',
    titleKey: 'admin.itemsSection.capacity.title',
    descKey: 'admin.itemsSection.capacity.desc',
  },
  'items-generator': {
    icon: PackagePlus,
    group: 'items',
    tab: 'items',
    titleKey: 'admin.itemsSection.generator.title',
    descKey: 'admin.itemsSection.generator.desc',
  },
  'items-delete': {
    icon: Trash2,
    group: 'items',
    tab: 'items',
    titleKey: 'admin.itemsSection.delete.title',
    descKey: 'admin.itemsSection.delete.desc',
  },

  // starter / starter
  'starter-event': {
    icon: Sparkles,
    group: 'starter',
    tab: 'starter',
    titleKey: 'admin.starterEvent.title',
    descKey: 'admin.starterEvent.sectionDesc',
  },
  'starter-general': {
    icon: Compass,
    group: 'starter',
    tab: 'starter',
    titleKey: 'admin.starterSection.general.title',
    descKey: 'admin.starterSection.general.desc',
  },
  'starter-boost': {
    icon: Zap,
    group: 'starter',
    tab: 'starter',
    titleKey: 'admin.starterSection.boost.title',
    descKey: 'admin.starterSection.boost.desc',
  },
  'starter-slots': {
    icon: Boxes,
    group: 'starter',
    tab: 'starter',
    titleKey: 'admin.starterSection.slots.title',
    descKey: 'admin.starterSection.slots.desc',
  },

  // shop / shop-goods
  'shop-stock': {
    icon: Store,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.shopSection.stock.title',
    descKey: 'admin.shopSection.stock.desc',
  },
  'price-table': {
    icon: Tag,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.battleSection.priceTable.title',
    descKey: 'admin.battleSection.priceTable.desc',
  },
  'shop-module-drop': {
    icon: Cpu,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.shopSection.moduleDrop.title',
    descKey: 'admin.shopSection.moduleDrop.desc',
  },
  'shop-force-add': {
    icon: SquarePlus,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.shopSection.forceAdd.title',
    descKey: 'admin.shopSection.forceAdd.desc',
  },

  // shop / shop-supply
  'supply-shop': {
    icon: ShoppingCart,
    group: 'shop-supply',
    tab: 'shop',
    titleKey: 'admin.battleSection.supplyShop.title',
    descKey: 'admin.battleSection.supplyShop.desc',
  },
  'crate-shop': {
    icon: Box,
    group: 'shop-supply',
    tab: 'shop',
    titleKey: 'admin.battleSection.crateShop.title',
    descKey: 'admin.battleSection.crateShop.desc',
  },

  // shop / shop-cards
  'card-shop': {
    icon: CreditCard,
    group: 'shop-cards',
    tab: 'shop',
    titleKey: 'admin.cardShop.title',
    descKey: 'admin.cardShop.sectionDesc',
  },
  'buff-cards': {
    icon: Ticket,
    group: 'shop-cards',
    tab: 'shop',
    titleKey: 'admin.buffCards.title',
    descKey: 'admin.buffCards.sectionDesc',
  },
  'card-tiers-medals': {
    icon: Medal,
    group: 'shop-cards',
    tab: 'shop',
    titleKey: 'admin.cardTiersMedals.title',
    descKey: 'admin.cardTiersMedals.sectionDesc',
  },
  vouchers: {
    icon: Receipt,
    group: 'shop-cards',
    tab: 'shop',
    titleKey: 'admin.voucher.sectionTitle',
    descKey: 'admin.voucher.sectionDesc',
  },

  // skills / skill-editor
  'skill-editor': {
    icon: PencilRuler,
    group: 'skill-editor',
    tab: 'skills',
    titleKey: 'admin.skillEditor.title',
    descKey: 'admin.skillEditor.sectionDesc',
  },
  'skills-actions': {
    icon: ListChecks,
    group: 'skill-editor',
    tab: 'skills',
    titleKey: 'admin.skillsSection.actions.title',
    descKey: 'admin.skillsSection.actions.desc',
  },

  // skills / skill-slots
  'active-slots': {
    icon: Zap,
    group: 'skill-slots',
    tab: 'skills',
    titleKey: 'admin.battleSection.activeSlots.title',
    descKey: 'admin.battleSection.activeSlots.desc',
  },
  'passive-slots': {
    icon: CircleDot,
    group: 'skill-slots',
    tab: 'skills',
    titleKey: 'admin.battleSection.passiveSlots.title',
    descKey: 'admin.battleSection.passiveSlots.desc',
  },
  'skill-tiers': {
    icon: Layers,
    group: 'skill-slots',
    tab: 'skills',
    titleKey: 'admin.battleSection.skillTiers.title',
    descKey: 'admin.battleSection.skillTiers.desc',
  },
  'skill-limits': {
    icon: TrendingUp,
    group: 'skill-slots',
    tab: 'skills',
    titleKey: 'admin.skillsSection.limits.title',
    descKey: 'admin.skillsSection.limits.desc',
  },

  // battle / battle-rules
  'battle-size': {
    icon: Users,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.battleSection.battleSize.title',
    descKey: 'admin.battleSection.battleSize.desc',
  },
  reinforcements: {
    icon: ShieldPlus,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.reinforcements.sectionTitle',
    descKey: 'admin.reinforcements.sectionDesc',
  },
  'turn-phase': {
    icon: Timer,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.battleSection.turnPhase.title',
    descKey: 'admin.battleSection.turnPhase.desc',
  },
  enrage: {
    icon: Flame,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.battleSection.enrage.title',
    descKey: 'admin.battleSection.enrage.desc',
  },
  'enemy-level': {
    icon: Gauge,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.battleSection.enemyLevel.title',
    descKey: 'admin.battleSection.enemyLevel.desc',
  },

  // battle / battle-resources
  'sp-economy': {
    icon: BatteryCharging,
    group: 'battle-resources',
    tab: 'battle',
    titleKey: 'admin.battleSection.spEconomy.title',
    descKey: 'admin.battleSection.spEconomy.desc',
  },
  'shield-regen': {
    icon: ShieldHalf,
    group: 'battle-resources',
    tab: 'battle',
    titleKey: 'admin.battleSection.shieldRegen.title',
    descKey: 'admin.battleSection.shieldRegen.desc',
  },
  'supply-economy': {
    icon: PackageCheck,
    group: 'battle-resources',
    tab: 'battle',
    titleKey: 'admin.battleSection.supplyEconomy.title',
    descKey: 'admin.battleSection.supplyEconomy.desc',
  },

  // battle / battle-rewards
  'battle-rewards': {
    icon: Trophy,
    group: 'battle-rewards',
    tab: 'battle',
    titleKey: 'admin.battleSection.battleRewards.title',
    descKey: 'admin.battleSection.battleRewards.desc',
  },
  'battle-penalty': {
    icon: TrendingDown,
    group: 'battle-rewards',
    tab: 'battle',
    titleKey: 'admin.battleSection.battlePenalty.title',
    descKey: 'admin.battleSection.battlePenalty.desc',
  },
  'reward-mult': {
    icon: Percent,
    group: 'battle-rewards',
    tab: 'battle',
    titleKey: 'admin.battleSection.rewardMult.title',
    descKey: 'admin.battleSection.rewardMult.desc',
  },
  'supply-rewards': {
    icon: Dices,
    group: 'battle-rewards',
    tab: 'battle',
    titleKey: 'admin.battleSection.supplyRewards.title',
    descKey: 'admin.battleSection.supplyRewards.desc',
  },

  // battle / battle-npc
  'npc-supply': {
    icon: Truck,
    group: 'battle-npc',
    tab: 'battle',
    titleKey: 'admin.battleSection.npcSupply.title',
    descKey: 'admin.battleSection.npcSupply.desc',
  },
  'npc-buff-cards': {
    icon: Bot,
    group: 'battle-npc',
    tab: 'battle',
    titleKey: 'admin.battleSection.npcBuffCards.title',
    descKey: 'admin.battleSection.npcBuffCards.desc',
  },
  'voice-lines': {
    icon: MessageSquare,
    group: 'battle-npc',
    tab: 'battle',
    titleKey: 'admin.battleSection.voice.title',
    descKey: 'admin.battleSection.voice.desc',
  },

  // display / display
  'frame-fx': {
    icon: WandSparkles,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleSection.frameFx.title',
    descKey: 'admin.battleSection.frameFx.desc',
  },
  'card-popup': {
    icon: Type,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleSection.cardPopup.title',
    descKey: 'admin.battleSection.cardPopup.desc',
  },
  'card-frames': {
    icon: LayoutGrid,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleSection.cardFrames.title',
    descKey: 'admin.battleSection.cardFrames.desc',
  },
  'status-defaults': {
    icon: BadgeInfo,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleSection.statusDefaults.title',
    descKey: 'admin.battleSection.statusDefaults.desc',
  },
  'log-rounds': {
    icon: ScrollText,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleSection.logRounds.title',
    descKey: 'admin.battleSection.logRounds.desc',
  },
  'notice-banner': {
    icon: BellRing,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.displaySection.notice.title',
    descKey: 'admin.displaySection.notice.desc',
  },

  // campaign / world
  'campaign-map-pack': {
    icon: Map,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.mapPack.title',
    descKey: 'admin.campaignSection.mapPack.desc',
  },
  'campaign-world-gen': {
    icon: Globe,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.worldGen.title',
    descKey: 'admin.campaignSection.worldGen.desc',
  },
  'campaign-world-clock': {
    icon: Clock,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.worldClock.sectionTitle',
    descKey: 'admin.worldClock.sectionDesc',
  },
  'campaign-month': {
    icon: CalendarDays,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.month.title',
    descKey: 'admin.campaignSection.month.desc',
  },
  events: {
    icon: PartyPopper,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.events.sectionTitle',
    descKey: 'admin.events.sectionDesc',
  },
  threat: {
    icon: ShieldAlert,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.threat.sectionTitle',
    descKey: 'admin.threat.sectionDesc',
  },

  // campaign / world-bases
  'campaign-bases': {
    icon: Castle,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.bases.title',
    descKey: 'admin.campaignSection.bases.desc',
  },
  'campaign-base-siege': {
    icon: Swords,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.baseSiege.title',
    descKey: 'admin.campaignSection.baseSiege.desc',
  },
  'campaign-pirates': {
    icon: Skull,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.pirates.title',
    descKey: 'admin.campaignSection.pirates.desc',
  },

  // baselife / baselife-switches
  'baselife-switches': {
    icon: SlidersHorizontal,
    group: 'baselife-switches',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.switches.title',
    descKey: 'admin.baselifeSection.switches.desc',
  },

  // baselife / baselife-tiers
  'baselife-tiers': {
    icon: Castle,
    group: 'baselife-tiers',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.tiers.title',
    descKey: 'admin.baselifeSection.tiers.desc',
  },

  // baselife / baselife-population
  'baselife-population': {
    icon: Users,
    group: 'baselife-population',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.population.title',
    descKey: 'admin.baselifeSection.population.desc',
  },

  // baselife / baselife-security
  'baselife-security': {
    icon: ShieldHalf,
    group: 'baselife-security',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.security.title',
    descKey: 'admin.baselifeSection.security.desc',
  },
  'baselife-clashes': {
    icon: Swords,
    group: 'baselife-security',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.clashes.title',
    descKey: 'admin.baselifeSection.clashes.desc',
  },

  // baselife / baselife-garrison
  'baselife-garrison': {
    icon: ShieldPlus,
    group: 'baselife-garrison',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.garrison.title',
    descKey: 'admin.baselifeSection.garrison.desc',
  },
  'baselife-chivien': {
    icon: Truck,
    group: 'baselife-garrison',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.chivien.title',
    descKey: 'admin.baselifeSection.chivien.desc',
  },

  // baselife / baselife-economy
  'baselife-supply': {
    icon: Package,
    group: 'baselife-economy',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.supply.title',
    descKey: 'admin.baselifeSection.supply.desc',
  },
  'baselife-economy': {
    icon: Coins,
    group: 'baselife-economy',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.economy.title',
    descKey: 'admin.baselifeSection.economy.desc',
  },

  // baselife / baselife-buildings
  'baselife-buildings': {
    icon: PencilRuler,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.buildings.title',
    descKey: 'admin.baselifeSection.buildings.desc',
  },
  'baselife-traits': {
    icon: Compass,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.traits.title',
    descKey: 'admin.baselifeSection.traits.desc',
  },

  // nation / nation-switches
  'nation-switches': {
    icon: SlidersHorizontal,
    group: 'nation-switches',
    tab: 'nation',
    titleKey: 'admin.nationSection.switches.title',
    descKey: 'admin.nationSection.switches.desc',
  },

  // nation / nation-managers
  'nation-hr': {
    icon: Users,
    group: 'nation-managers',
    tab: 'nation',
    titleKey: 'admin.nationSection.hr.title',
    descKey: 'admin.nationSection.hr.desc',
  },
  'nation-manager-effects': {
    icon: Sparkles,
    group: 'nation-managers',
    tab: 'nation',
    titleKey: 'admin.nationSection.managerEffects.title',
    descKey: 'admin.nationSection.managerEffects.desc',
  },

  // nation / nation-inbox
  'nation-inbox-auto': {
    icon: Coins,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'admin.nationSection.inboxAuto.title',
    descKey: 'admin.nationSection.inboxAuto.desc',
  },
  'nation-inbox-risk': {
    icon: ShieldAlert,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'admin.nationSection.inboxRisk.title',
    descKey: 'admin.nationSection.inboxRisk.desc',
  },
  'nation-withdraw': {
    icon: Receipt,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'admin.nationSection.withdraw.title',
    descKey: 'admin.nationSection.withdraw.desc',
  },

  // nation / nation-policies
  'nation-policies': {
    icon: ScrollText,
    group: 'nation-policies',
    tab: 'nation',
    titleKey: 'admin.nationSection.policies.title',
    descKey: 'admin.nationSection.policies.desc',
  },
  'nation-council': {
    icon: Users,
    group: 'nation-policies',
    tab: 'nation',
    titleKey: 'admin.nationSection.council.title',
    descKey: 'admin.nationSection.council.desc',
  },

  // nation / nation-enemy
  'nation-enemy-faction': {
    icon: Flag,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.enemyFaction.title',
    descKey: 'admin.nationSection.enemyFaction.desc',
  },
  'nation-enemy-doctrines': {
    icon: Skull,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.enemyDoctrines.title',
    descKey: 'admin.nationSection.enemyDoctrines.desc',
  },

  // nation / nation-fund
  'nation-battle-fund': {
    icon: Trophy,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.nationSection.battleFund.title',
    descKey: 'admin.nationSection.battleFund.desc',
  },
  'nation-wp-exchange': {
    icon: Coins,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.nationSection.wpExchange.title',
    descKey: 'admin.nationSection.wpExchange.desc',
  },

  // formation / formation
  'formation-capacities': {
    icon: LayoutGrid,
    group: 'formation',
    tab: 'formation',
    titleKey: 'admin.formationSection.capacities.title',
    descKey: 'admin.formationSection.capacities.desc',
  },
  'formation-modifiers': {
    icon: SlidersHorizontal,
    group: 'formation',
    tab: 'formation',
    titleKey: 'admin.formationSection.modifiers.title',
    descKey: 'admin.formationSection.modifiers.desc',
  },

  // system / tools
  cheats: {
    icon: FlaskConical,
    group: 'tools',
    tab: 'system',
    titleKey: 'admin.battleSection.cheats.title',
    descKey: 'admin.battleSection.cheats.desc',
  },
  'live-battle': {
    icon: Radio,
    group: 'tools',
    tab: 'system',
    titleKey: 'admin.battleSection.liveBattle.title',
    descKey: 'admin.battleSection.liveBattle.desc',
  },
  'supply-give-test': {
    icon: Gift,
    group: 'tools',
    tab: 'system',
    titleKey: 'admin.battleSection.supplyGive.title',
    descKey: 'admin.battleSection.supplyGive.desc',
  },

  // system / system
  'system-i18n': {
    icon: Languages,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.systemSection.i18n.title',
    descKey: 'admin.systemSection.i18n.desc',
  },
  'system-save': {
    icon: Save,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.systemSection.save.title',
    descKey: 'admin.systemSection.save.desc',
  },
  'system-errors': {
    icon: Bug,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.systemSection.errors.title',
    descKey: 'admin.systemSection.errors.desc',
  },
  'system-inspector': {
    icon: Search,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.systemSection.inspector.title',
    descKey: 'admin.systemSection.inspector.desc',
  },
  contentSource: {
    icon: Globe,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.systemSection.contentSource.title',
    descKey: 'admin.systemSection.contentSource.desc',
  },
};

export interface ResolvedAdminSectionMeta {
  icon: LucideIcon;
  group: AdminGroupId;
  tab: AdminThemeTabId;
  color: string;
}

export function getAdminSectionMeta(id: string): ResolvedAdminSectionMeta {
  const entry = ADMIN_SECTION_META[id];
  if (!entry) {
    return {
      icon: Settings2,
      group: 'system',
      tab: 'system',
      color: ADMIN_THEME.fallback,
    };
  }
  return {
    icon: entry.icon,
    group: entry.group,
    tab: entry.tab,
    color: getAdminGroupColor(entry.group),
  };
}
