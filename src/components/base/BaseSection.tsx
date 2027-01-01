import type { ReactNode } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Coins,
  MapPin,
  Newspaper,
  PartyPopper,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

export const BASE_SECTION_STORAGE_KEY = 'dreamAce.baseScreen.sections.v2';

export type BaseSectionTone = 0 | 1 | 2 | 3;

const SECTION_TONE_CLASSES: Record<BaseSectionTone, string> = {
  0: 'bg-[#0C121D] border-slate-800/90',
  1: 'bg-[#101726] border-slate-800',
  2: 'bg-[#0B101A] border-slate-800/80',
  3: 'bg-[#121B2B] border-slate-700/80',
};

export type BaseSectionPrefs = Record<string, boolean>;

export function readBaseSectionPrefs(): BaseSectionPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {};
    }
    const raw = window.localStorage.getItem(BASE_SECTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const out: BaseSectionPrefs = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function writeBaseSectionPrefs(prefs: BaseSectionPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(BASE_SECTION_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota / privacy errors
  }
}

/** Icon and colour of each topic, the same as in the jump bar above. */
const SECTION_ICON: Record<string, { Icon: LucideIcon; cls: string }> = {
  active_ops: { Icon: Swords, cls: 'text-amber-300 bg-amber-500/15' },
  manager: { Icon: UserRound, cls: 'text-violet-300 bg-violet-500/15' },
  history: { Icon: Activity, cls: 'text-cyan-300 bg-cyan-500/15' },
  buffs: { Icon: Sparkles, cls: 'text-fuchsia-300 bg-fuchsia-500/15' },
  events: { Icon: PartyPopper, cls: 'text-pink-300 bg-pink-500/15' },
  fund: { Icon: Coins, cls: 'text-yellow-300 bg-yellow-500/15' },
  overview_info: { Icon: MapPin, cls: 'text-blue-300 bg-blue-500/15' },
  residents: { Icon: Users, cls: 'text-teal-300 bg-teal-500/15' },
  forces: { Icon: Shield, cls: 'text-sky-300 bg-sky-500/15' },
  civil_force: { Icon: ArrowLeftRight, cls: 'text-lime-300 bg-lime-500/15' },
  gear_stock: { Icon: Warehouse, cls: 'text-orange-300 bg-orange-500/15' },
  buildings: { Icon: Building2, cls: 'text-emerald-300 bg-emerald-500/15' },
  actions: { Icon: ClipboardList, cls: 'text-indigo-300 bg-indigo-500/15' },
  log: { Icon: Newspaper, cls: 'text-rose-300 bg-rose-500/15' },
};

export interface BaseSectionProps {
  id: string;
  title: string;
  summary?: ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  tone?: BaseSectionTone;
  testId?: string;
  children?: ReactNode;
}

export function BaseSection({
  id,
  title,
  summary,
  isOpen,
  onToggle,
  tone = 0,
  testId,
  children,
}: BaseSectionProps) {
  const look = SECTION_ICON[id];
  const toneClass = SECTION_TONE_CLASSES[tone] ?? SECTION_TONE_CLASSES[0];

  return (
    <section
      data-testid={testId ?? `base-section-${id}`}
      className={`rounded-lg border ${toneClass} min-w-0 max-w-full overflow-hidden`}
    >
      <button
        type="button"
        data-testid={`base-section-toggle-${id}`}
        aria-expanded={isOpen}
        aria-controls={`base-section-body-${id}`}
        onClick={onToggle}
        className="w-full min-h-[44px] px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 text-left hover:bg-slate-800/40 transition-colors cursor-pointer min-w-0"
      >
        <span className="text-slate-300 shrink-0 inline-flex items-center" aria-hidden="true">
          {isOpen ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </span>
        {look && (
          <span
            className={`w-8 h-8 rounded shrink-0 inline-flex items-center justify-center ${look.cls}`}
          >
            <look.Icon className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
        )}
        <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-100 shrink-0">
          {title}
        </span>
        {summary !== undefined && summary !== null && summary !== '' && (
          <>
            <span className="text-slate-500 shrink-0" aria-hidden="true">
              ·
            </span>
            <span
              data-testid={`base-section-summary-${id}`}
              className="text-xs text-slate-300 min-w-0 max-w-full break-words leading-snug"
            >
              {summary}
            </span>
          </>
        )}
      </button>

      {isOpen && (
        <div
          id={`base-section-body-${id}`}
          data-testid={`base-section-body-${id}`}
          className="border-t border-slate-800/70 px-3 sm:px-4 py-3 min-w-0 max-w-full"
        >
          {children}
        </div>
      )}
    </section>
  );
}
