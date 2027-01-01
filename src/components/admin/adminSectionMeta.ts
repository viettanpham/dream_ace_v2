import {
  Archive,
  Award,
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
  Cloud,
  Coins,
  Compass,
  Cpu,
  CreditCard,
  Dices,
  Eye,
  Flag,
  Flame,
  FlaskConical,
  Gauge,
  Gift,
  Globe,
  HandCoins,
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
  RefreshCw,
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
  | 'events'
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
  | 'baselife-residents'
  | 'nation-switches'
  | 'nation-managers'
  | 'nation-inbox'
  | 'nation-policies'
  | 'nation-enemy'
  | 'nation-fund'
  | 'events'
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
  sections: Record<string, string>;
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
    sections: sanitizeColorMap(obj.sections, fallback),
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

const SHADE_HUE_STEPS = [-36, -24, -12, 0, 12, 24, 36] as const;

function normalizeHex6(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return null;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

function hexToHsl(hex6: string): { h: number; s: number; l: number } {
  const r = parseInt(hex6.slice(1, 3), 16) / 255;
  const g = parseInt(hex6.slice(3, 5), 16) / 255;
  const b = parseInt(hex6.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) {
    return { h: 0, s: 0, l: l * 100 };
  }
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) {
    h = ((g - b) / d) % 6;
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = ((hDeg % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c;
    g1 = x;
    b1 = 0;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
    b1 = 0;
  } else if (h < 180) {
    r1 = 0;
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    r1 = 0;
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    g1 = 0;
    b1 = c;
  } else {
    r1 = c;
    g1 = 0;
    b1 = x;
  }
  const toHex2 = (v: number) =>
    Math.round(Math.max(0, Math.min(255, (v + m) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex2(r1)}${toHex2(g1)}${toHex2(b1)}`;
}

export function shadeForSection(groupHex: string, sectionId: string): string {
  const safeGroupHex = normalizeHex6(groupHex);
  if (!safeGroupHex) return DEFAULT_FALLBACK_HEX;
  if (typeof sectionId !== 'string' || sectionId.length === 0) {
    return safeGroupHex;
  }
  let hash = 2166136261;
  for (let i = 0; i < sectionId.length; i += 1) {
    hash ^= sectionId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const step = SHADE_HUE_STEPS[(hash >>> 0) % SHADE_HUE_STEPS.length];
  const hsl = hexToHsl(safeGroupHex);
  const nextH = (hsl.h + step + 360) % 360;
  const nextS = Math.max(55, hsl.s);
  const nextL = Math.max(55, Math.min(70, hsl.l));
  return hslToHex(nextH, nextS, nextL);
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
  events: { icon: PartyPopper, color: getAdminTabColor('events') },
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
  'baselife-residents': {
    color: getAdminGroupColor('baselife-residents'),
    icon: Users,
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
  events: {
    color: getAdminGroupColor('events'),
    icon: PartyPopper,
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
  'starter-grant-funds': {
    icon: HandCoins,
    group: 'starter',
    tab: 'starter',
    titleKey: 'admin.starterSection.grantFunds.title',
    descKey: 'admin.starterSection.grantFunds.desc',
  },

  // shop / shop-goods
  'shop-stock': {
    icon: Store,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.shopSection.stock.title',
    descKey: 'admin.shopSection.stock.desc',
  },
  'shop-wp-refresh': {
    icon: RefreshCw,
    group: 'shop-goods',
    tab: 'shop',
    titleKey: 'admin.shopSection.wpRefresh.title',
    descKey: 'admin.shopSection.wpRefresh.desc',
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
  'value-card-shop': {
    icon: CreditCard,
    group: 'shop-cards',
    tab: 'shop',
    titleKey: 'admin.valueCardShop.sectionTitle',
    descKey: 'admin.valueCardShop.sectionDesc',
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
  stun: {
    icon: ShieldAlert,
    group: 'battle-rules',
    tab: 'battle',
    titleKey: 'admin.stun.sectionTitle',
    descKey: 'admin.stun.sectionDesc',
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
  mysteryBoxes: {
    icon: Gift,
    group: 'battle-rewards',
    tab: 'battle',
    titleKey: 'admin.mysteryBox.title',
    descKey: 'admin.mysteryBox.desc',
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
  'battle-status-strip': {
    icon: Gauge,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.battleStatusStrip.sectionTitle',
    descKey: 'admin.battleStatusStrip.sectionDesc',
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
  'player-extra-info': {
    icon: Eye,
    group: 'display',
    tab: 'display',
    titleKey: 'admin.displaySection.extraInfo.title',
    descKey: 'admin.displaySection.extraInfo.desc',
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
  'events-settings': {
    icon: Sliders,
    group: 'events',
    tab: 'events',
    titleKey: 'admin.eventsSection.settings.title',
    descKey: 'admin.eventsSection.settings.desc',
  },
  'events-world': {
    icon: Globe,
    group: 'events',
    tab: 'events',
    titleKey: 'admin.eventsSection.world.title',
    descKey: 'admin.eventsSection.world.desc',
  },
  'events-world-fx': {
    icon: Globe,
    group: 'events',
    tab: 'events',
    titleKey: 'worldFx.admin.sectionTitle',
    descKey: 'worldFx.admin.sectionDesc',
  },
  'events-nation': {
    icon: Landmark,
    group: 'events',
    tab: 'events',
    titleKey: 'admin.eventsSection.nation.title',
    descKey: 'admin.eventsSection.nation.desc',
  },
  'events-base': {
    icon: Castle,
    group: 'events',
    tab: 'events',
    titleKey: 'admin.eventsSection.base.title',
    descKey: 'admin.eventsSection.base.desc',
  },
  events: {
    icon: PartyPopper,
    group: 'events',
    tab: 'events',
    titleKey: 'admin.events.sectionTitle',
    descKey: 'admin.events.sectionDesc',
  },
  'events-raids-last-hope': {
    icon: Skull,
    group: 'events',
    tab: 'events',
    titleKey: 'raid.admin.sectionTitle',
    descKey: 'raid.admin.sectionDesc',
  },
  'starter-support': {
    icon: ShieldPlus,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.starterSupport.sectionTitle',
    descKey: 'admin.starterSupport.sectionDesc',
  },
  'world-level': {
    icon: Globe,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.worldLevel.sectionTitle',
    descKey: 'admin.worldLevel.sectionDesc',
  },
  'rookie-boost': {
    icon: CreditCard,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.rookieBoost.sectionTitle',
    descKey: 'admin.rookieBoost.sectionDesc',
  },
  'event-caps': {
    icon: SlidersHorizontal,
    group: 'world',
    tab: 'campaign',
    titleKey: 'admin.eventCaps.sectionTitle',
    descKey: 'admin.eventCaps.sectionDesc',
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
  'campaign-base-buffs': {
    icon: ShieldPlus,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.baseBuffs.title',
    descKey: 'admin.campaignSection.baseBuffs.desc',
  },
  'campaign-nation-buffs': {
    icon: Sparkles,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.nationBuffs.title',
    descKey: 'admin.campaignSection.nationBuffs.desc',
  },
  'campaign-base-types': {
    icon: Layers,
    group: 'world-bases',
    tab: 'campaign',
    titleKey: 'admin.campaignSection.baseTypes.title',
    descKey: 'admin.campaignSection.baseTypes.desc',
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
  'baselife-capital-scale': {
    icon: Landmark,
    group: 'baselife-tiers',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.capitalScale.title',
    descKey: 'admin.baselifeSection.capitalScale.desc',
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
  'baselife-trade': {
    icon: Map,
    group: 'baselife-economy',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.trade.title',
    descKey: 'admin.baselifeSection.trade.desc',
  },

  // baselife / baselife-buildings
  'baselife-buildings': {
    icon: PencilRuler,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.buildings.title',
    descKey: 'admin.baselifeSection.buildings.desc',
  },
  'baselife-building-catalog': {
    icon: Boxes,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.buildingCatalog.title',
    descKey: 'admin.baselifeSection.buildingCatalog.desc',
  },
  'baselife-building-rules': {
    icon: Sliders,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.buildingRules.title',
    descKey: 'admin.baselifeSection.buildingRules.desc',
  },
  'baselife-traits': {
    icon: Compass,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.traits.title',
    descKey: 'admin.baselifeSection.traits.desc',
  },
  'baselife-combat-skills': {
    icon: Swords,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.combatSkills.title',
    descKey: 'admin.baselifeSection.combatSkills.desc',
  },
  'baselife-cruise-missile': {
    icon: ShieldHalf,
    group: 'baselife-buildings',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.cruiseMissile.title',
    descKey: 'admin.baselifeSection.cruiseMissile.desc',
  },

  // baselife / baselife-residents (P2-11b)
  'baselife-nano': {
    icon: Boxes,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.nano.title',
    descKey: 'admin.baselifeSection.nano.desc',
  },
  'baselife-jobs': {
    icon: Coins,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.jobs.title',
    descKey: 'admin.baselifeSection.jobs.desc',
  },
  'baselife-mood': {
    icon: Gauge,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.mood.title',
    descKey: 'admin.baselifeSection.mood.desc',
  },
  'baselife-migration': {
    icon: Users,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.migration.title',
    descKey: 'admin.baselifeSection.migration.desc',
  },
  'baselife-camp': {
    icon: ShieldHalf,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.camp.title',
    descKey: 'admin.baselifeSection.camp.desc',
  },
  'baselife-relocation': {
    icon: Map,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.relocation.title',
    descKey: 'admin.baselifeSection.relocation.desc',
  },
  'baselife-gov-aid': {
    icon: Landmark,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.govAid.title',
    descKey: 'admin.baselifeSection.govAid.desc',
  },
  'baselife-production': {
    icon: Cpu,
    group: 'baselife-residents',
    tab: 'baselife',
    titleKey: 'admin.baselifeSection.production.title',
    descKey: 'admin.baselifeSection.production.desc',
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
  'nation-base-reinforce': {
    icon: ShieldAlert,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'baseReinforce.admin.sectionTitle',
    descKey: 'baseReinforce.admin.sectionDesc',
  },
  'nation-civil-force': {
    icon: Users,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'civilForce.admin.sectionTitle',
    descKey: 'civilForce.admin.sectionDesc',
  },
  'nation-secretaries': {
    icon: Award,
    group: 'nation-inbox',
    tab: 'nation',
    titleKey: 'sec.admin.sectionTitle',
    descKey: 'sec.admin.sectionDesc',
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
  'nation-enemy-economy': {
    icon: Coins,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.enemyEconomy.title',
    descKey: 'admin.nationSection.enemyEconomy.desc',
  },
  'nation-enemy-intel': {
    icon: Eye,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.enemyIntel.title',
    descKey: 'admin.nationSection.enemyIntel.desc',
  },
  'nation-intel-merchant': {
    icon: Compass,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.intelMerchant.title',
    descKey: 'admin.nationSection.intelMerchant.desc',
  },
  'nation-storyteller': {
    icon: Skull,
    group: 'nation-enemy',
    tab: 'nation',
    titleKey: 'admin.nationSection.storyteller.title',
    descKey: 'admin.nationSection.storyteller.desc',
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
  'nation-base-aid': {
    icon: HandCoins,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.nationSection.baseAid.title',
    descKey: 'admin.nationSection.baseAid.desc',
  },
  'nation-init': {
    icon: Coins,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.nationSection.init.title',
    descKey: 'admin.nationSection.init.desc',
  },
  'nation-fleet-hire': {
    icon: ShieldPlus,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.fleetHire.sectionTitle',
    descKey: 'admin.fleetHire.sectionDesc',
  },
  'nation-cmdr-fleets': {
    icon: Flag,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.cmdrFleets.sectionTitle',
    descKey: 'admin.cmdrFleets.sectionDesc',
  },
  'nation-muster': {
    icon: Compass,
    group: 'nation-fund',
    tab: 'nation',
    titleKey: 'admin.muster.title',
    descKey: 'admin.muster.desc',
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
  configOnline: {
    icon: Cloud,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.configOnline.title',
    descKey: 'admin.configOnline.desc',
  },
  betaAccounts: {
    icon: Users,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.accounts.title',
    descKey: 'admin.accounts.desc',
  },
  configTransfer: {
    icon: Archive,
    group: 'system',
    tab: 'system',
    titleKey: 'admin.configTransfer.title',
    descKey: 'admin.configTransfer.desc',
  },
};

export interface ResolvedAdminSectionMeta {
  icon: LucideIcon;
  group: AdminGroupId;
  tab: AdminThemeTabId;
  color: string;
}

export function getAdminSectionMeta(
  id: string,
  theme: SanitizedAdminTheme = ADMIN_THEME
): ResolvedAdminSectionMeta {
  const entry = ADMIN_SECTION_META[id];
  if (!entry) {
    return {
      icon: Settings2,
      group: 'system',
      tab: 'system',
      color: theme.fallback,
    };
  }
  const groupColor = getAdminGroupColor(entry.group, theme);
  const hasOverride =
    Boolean(theme.sections) &&
    Object.prototype.hasOwnProperty.call(theme.sections, id);
  return {
    icon: entry.icon,
    group: entry.group,
    tab: entry.tab,
    color: hasOverride
      ? sanitizeAdminThemeColor(theme.sections[id], groupColor)
      : shadeForSection(groupColor, id),
  };
}
