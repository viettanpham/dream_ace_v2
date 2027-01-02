import {
  ArrowUpCircle,
  Ban,
  Bot,
  Check,
  ChevronsUpDown,
  Coins,
  CornerDownLeft,
  Eye,
  Flag,
  Hammer,
  HelpCircle,
  List,
  Map,
  Navigation,
  Rocket,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
  Wrench,
  HeartPulse,
  X,
  type LucideIcon,
} from 'lucide-react';

const ICONS = {
  attack: Rocket,
  auto: Bot,
  move: Navigation,
  recall: CornerDownLeft,
  buy: ShoppingCart,
  sell: Coins,
  upgrade: ArrowUpCircle,
  build: Hammer,
  repair: HeartPulse,
  equip: Wrench,
  ok: Check,
  no: Ban,
  cancel: X,
  remove: Trash2,
  surrender: Flag,
  see: Eye,
  map: Map,
  help: HelpCircle,
  edit: SlidersHorizontal,
  fold: ChevronsUpDown,
  list: List,
} satisfies Record<string, LucideIcon>;

export type BtnIconName = keyof typeof ICONS;

/** Leading icon of a text button. One meaning = one icon in the whole game. */
export function BtnIcon({ n, gap = false }: { n: BtnIconName; gap?: boolean }) {
  const Icon = ICONS[n];
  return (
    <Icon
      aria-hidden="true"
      className={`btn-ico inline-block align-[-3px] w-4 h-4 shrink-0 ${gap ? 'mr-1.5' : ''}`}
    />
  );
}
