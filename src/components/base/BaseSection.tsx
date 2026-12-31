import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export const BASE_SECTION_STORAGE_KEY = 'dreamAce.baseScreen.sections.v1';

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
