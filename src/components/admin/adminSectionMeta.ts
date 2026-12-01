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

export type AdminThemeTabId =
  | 'pilot'
  | 'items'
  | 'starter'
  | 'shop'
  | 'skills'
  | 'battle'
  | 'campaign'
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
}

export const ADMIN_SECTION_META: Record<string, AdminSectionMetaEntry> = {
  // pilot / pilot
  'pilot-level-exp': { icon: TrendingUp, group: 'pilot', tab: 'pilot' },
  'pilot-stats-gears': { icon: Sliders, group: 'pilot', tab: 'pilot' },
  'pilot-currency': { icon: Coins, group: 'pilot', tab: 'pilot' },

  // items / items
  'items-generator': { icon: PackagePlus, group: 'items', tab: 'items' },
  'items-delete': { icon: Trash2, group: 'items', tab: 'items' },
  'inventory-capacity': { icon: Archive, group: 'items', tab: 'items' },

  // starter / starter
  'starter-event': { icon: Sparkles, group: 'starter', tab: 'starter' },
  'starter-general': { icon: Compass, group: 'starter', tab: 'starter' },
  'starter-boost': { icon: Zap, group: 'starter', tab: 'starter' },
  'starter-slots': { icon: Boxes, group: 'starter', tab: 'starter' },

  // shop / shop-goods
  'shop-stock': { icon: Store, group: 'shop-goods', tab: 'shop' },
  'price-table': { icon: Tag, group: 'shop-goods', tab: 'shop' },
  'shop-module-drop': { icon: Cpu, group: 'shop-goods', tab: 'shop' },
  'shop-force-add': { icon: SquarePlus, group: 'shop-goods', tab: 'shop' },

  // shop / shop-supply
  'supply-shop': { icon: ShoppingCart, group: 'shop-supply', tab: 'shop' },
  'crate-shop': { icon: Box, group: 'shop-supply', tab: 'shop' },

  // shop / shop-cards
  'card-shop': { icon: CreditCard, group: 'shop-cards', tab: 'shop' },
  'buff-cards': { icon: Ticket, group: 'shop-cards', tab: 'shop' },
  'card-tiers-medals': { icon: Medal, group: 'shop-cards', tab: 'shop' },
  vouchers: { icon: Receipt, group: 'shop-cards', tab: 'shop' },

  // skills / skill-editor
  'skill-editor': { icon: PencilRuler, group: 'skill-editor', tab: 'skills' },
  'skills-actions': { icon: ListChecks, group: 'skill-editor', tab: 'skills' },

  // skills / skill-slots
  'active-slots': { icon: Zap, group: 'skill-slots', tab: 'skills' },
  'passive-slots': { icon: CircleDot, group: 'skill-slots', tab: 'skills' },
  'skill-tiers': { icon: Layers, group: 'skill-slots', tab: 'skills' },
  'skill-limits': { icon: TrendingUp, group: 'skill-slots', tab: 'skills' },

  // battle / battle-rules
  'battle-size': { icon: Users, group: 'battle-rules', tab: 'battle' },
  reinforcements: { icon: ShieldPlus, group: 'battle-rules', tab: 'battle' },
  'turn-phase': { icon: Timer, group: 'battle-rules', tab: 'battle' },
  enrage: { icon: Flame, group: 'battle-rules', tab: 'battle' },
  'enemy-level': { icon: Gauge, group: 'battle-rules', tab: 'battle' },

  // battle / battle-resources
  'sp-economy': {
    icon: BatteryCharging,
    group: 'battle-resources',
    tab: 'battle',
  },
  'shield-regen': {
    icon: ShieldHalf,
    group: 'battle-resources',
    tab: 'battle',
  },
  'supply-economy': {
    icon: PackageCheck,
    group: 'battle-resources',
    tab: 'battle',
  },

  // battle / battle-rewards
  'battle-rewards': { icon: Trophy, group: 'battle-rewards', tab: 'battle' },
  'battle-penalty': {
    icon: TrendingDown,
    group: 'battle-rewards',
    tab: 'battle',
  },
  'reward-mult': { icon: Percent, group: 'battle-rewards', tab: 'battle' },
  'supply-rewards': { icon: Dices, group: 'battle-rewards', tab: 'battle' },

  // battle / battle-npc
  'npc-supply': { icon: Truck, group: 'battle-npc', tab: 'battle' },
  'npc-buff-cards': { icon: Bot, group: 'battle-npc', tab: 'battle' },
  'voice-lines': { icon: MessageSquare, group: 'battle-npc', tab: 'battle' },

  // display / display
  'frame-fx': { icon: WandSparkles, group: 'display', tab: 'display' },
  'card-popup': { icon: Type, group: 'display', tab: 'display' },
  'card-frames': { icon: LayoutGrid, group: 'display', tab: 'display' },
  'status-defaults': { icon: BadgeInfo, group: 'display', tab: 'display' },
  'log-rounds': { icon: ScrollText, group: 'display', tab: 'display' },
  'notice-banner': { icon: BellRing, group: 'display', tab: 'display' },

  // campaign / world
  'campaign-map-pack': { icon: Map, group: 'world', tab: 'campaign' },
  'campaign-world-gen': { icon: Globe, group: 'world', tab: 'campaign' },
  'campaign-world-clock': { icon: Clock, group: 'world', tab: 'campaign' },
  'campaign-month': { icon: CalendarDays, group: 'world', tab: 'campaign' },
  events: { icon: PartyPopper, group: 'world', tab: 'campaign' },

  // campaign / world-bases
  'campaign-bases': { icon: Castle, group: 'world-bases', tab: 'campaign' },
  'campaign-base-siege': { icon: Swords, group: 'world-bases', tab: 'campaign' },
  'campaign-pirates': { icon: Skull, group: 'world-bases', tab: 'campaign' },

  // formation / formation
  'formation-capacities': {
    icon: LayoutGrid,
    group: 'formation',
    tab: 'formation',
  },
  'formation-modifiers': {
    icon: SlidersHorizontal,
    group: 'formation',
    tab: 'formation',
  },

  // system / tools
  cheats: { icon: FlaskConical, group: 'tools', tab: 'system' },
  'live-battle': { icon: Radio, group: 'tools', tab: 'system' },
  'supply-give-test': { icon: Gift, group: 'tools', tab: 'system' },

  // system / system
  'system-i18n': { icon: Languages, group: 'system', tab: 'system' },
  'system-save': { icon: Save, group: 'system', tab: 'system' },
  'system-errors': { icon: Bug, group: 'system', tab: 'system' },
  'system-inspector': { icon: Search, group: 'system', tab: 'system' },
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
